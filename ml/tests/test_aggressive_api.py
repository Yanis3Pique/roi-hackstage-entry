"""Django DB + HTTP integration tests. Run via manage.py test, never a live server."""
import copy
import json
import os
import tempfile
from pathlib import Path
from unittest.mock import patch, Mock

import numpy as np
from django.test import TestCase
from ml.catalog import ROOT, validate
from backend.models import Campaign, Vote
from backend.views import catalog
from ml.tests.test_aggressive_ml import make_rows, Q

class AggressiveAPI(TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name);self.rows=make_rows(8)
        for row in self.rows:
            row["textModel"] = (
                "mistral-embed"
                if row.get("textEmbedding") is not None
                else None
            )
        self.path=self.root/'catalog.json';self.path.write_text(json.dumps(self.rows));self.brief=json.loads((ROOT/'fixtures/brief.json').read_text())
        p=patch.dict(os.environ,{'ROI_CATALOG':str(self.path),'ROI_FUSION_MODE':'visual','ROI_DATA_DIR':str(self.root)});p.start();self.addCleanup(p.stop)
        catalog.cache_clear();self.addCleanup(catalog.cache_clear)
        self.encoder=Mock();self.encoder.encode_text.return_value=np.array([Q]);p=patch('backend.views.visual_encoder',return_value=self.encoder);p.start();self.addCleanup(p.stop)
        p=patch('ml.nlp.pipeline.requests.post',side_effect=AssertionError('Network forbidden in tests'));p.start();self.addCleanup(p.stop)
    def post(self,path,payload):return self.client.post('/api/'+path,payload,content_type='application/json')
    def create(self,brief=None):
        r=self.post('campaigns',self.brief if brief is None else brief);self.assertEqual(r.status_code,201,r.content);validate('CampaignCreated',r.json());return r.json()['campaignId']
    def vote(self,cid,clip,verdict):return self.post('feedback',dict(campaignId=cid,clipId=clip,verdict=verdict))
    def test_public_api_no_internal_embeddings(self):
        response=self.client.get('/api/clips');self.assertEqual(response.status_code,200);data=response.json();validate('ClipList',data);self.assertEqual(len(data['clips']),8);self.assertTrue(all(set(r)=={'id','creatorId','traits'} for r in data['clips']))
    def test_brief_title_description_only_in_query(self):
        self.create();self.encoder.encode_text.assert_called_once_with([self.brief['title']+' '+self.brief['description']])
    def test_idempotent_vote_and_change(self):
        cid=self.create();clip=self.rows[0]['id'];a=self.vote(cid,clip,'like');self.assertEqual(a.status_code,200);self.assertEqual(self.vote(cid,clip,'like').json(),a.json());self.assertEqual(Vote.objects.count(),1)
        b=self.vote(cid,clip,'pass');self.assertEqual(b.status_code,200);self.assertEqual(Vote.objects.get().verdict,'pass');self.assertFalse(any(clip in r['supportingClipIds'] for r in b.json()['creatorRanking']));self.assertEqual(self.encoder.encode_text.call_count,1)
    def test_campaign_state_isolation(self):
        a,b=self.create(),self.create();clip=self.rows[0]['id'];self.vote(a,clip,'pass');self.vote(b,clip,'super');self.assertEqual(Vote.objects.count(),2);self.assertEqual(Vote.objects.get(campaign_id=a).verdict,'pass');self.assertEqual(Vote.objects.get(campaign_id=b).verdict,'super')
    def test_full_deck_with_schema_validation(self):
        cid=self.create();seen=set()
        for row in self.rows:
            r=self.vote(cid,row['id'],'pass');self.assertEqual(r.status_code,200);data=r.json();validate('FeedbackResult',data);seen.add(row['id']);self.assertNotIn(data['nextClipId'],seen)
        self.assertIsNone(data['nextClipId']);self.assertEqual(data['creatorRanking'],[]);self.assertEqual(Vote.objects.count(),8)
    def test_invalid_briefs_no_state(self):
        bad=[{},[],None]
        for key,value in [('paidSlots',0),('deliveryDeadline','tomorrow'),('categories','sport'),('feePerCreator',{'amountMinor':-1,'currency':'RON'}),('unexpected',True)]:bad.append(dict(self.brief,**{key:value}))
        for b in bad:
            with self.subTest(b=b):self.assertEqual(self.post('campaigns',b).status_code,400)
        self.assertEqual(Campaign.objects.count(),0);self.encoder.encode_text.assert_not_called()
    def test_bad_json_and_invalid_utf8(self):
        for body in [b'{',b'\xff',b'null']:
            with self.subTest(body=body):self.assertEqual(self.client.post('/api/campaigns',body,content_type='application/json').status_code,400)
    def test_invalid_votes_do_not_mutate(self):
        cid=self.create();clip=self.rows[0]['id'];self.vote(cid,clip,'like')
        for v in ['LOVE','',None,1,True]:self.assertEqual(self.vote(cid,clip,v).status_code,400)
        self.assertEqual(self.vote(cid,'missing','like').status_code,404);self.assertEqual(self.vote('not-uuid',clip,'like').status_code,404);self.assertEqual(Vote.objects.count(),1);self.assertEqual(Vote.objects.get().verdict,'like')
    def test_methods(self):
        self.assertEqual(self.client.get('/api/campaigns').status_code,405);self.assertEqual(self.client.get('/api/feedback').status_code,405);self.assertEqual(self.post('clips',{}).status_code,405)
    def test_catalog_revision_rejects_old_campaign(self):
        cid=self.create();self.rows[0]['caption']='changed';self.path.write_text(json.dumps(self.rows));catalog.cache_clear();self.assertEqual(self.vote(cid,self.rows[0]['id'],'like').status_code,409);self.assertEqual(Vote.objects.count(),0)
    def test_ranking_failure_rolls_back_vote(self):
        cid=self.create();self.client.raise_request_exception=False
        with patch('backend.views.rank',side_effect=ValueError('forced')):self.assertEqual(self.vote(cid,self.rows[0]['id'],'like').status_code,500)
        self.assertEqual(Vote.objects.count(),0)
    def test_swipable_false_vote_rejected(self):
        self.rows[0]['swipable']=False;self.path.write_text(json.dumps(self.rows));cid=self.create();self.assertEqual(self.vote(cid,self.rows[0]['id'],'like').status_code,400);self.assertEqual(Vote.objects.count(),0)
    def test_nonfinite_json_returns_400(self):
        b=dict(self.brief,paidSlots=float('nan'));body=json.dumps(b);self.assertEqual(self.client.post('/api/campaigns',body,content_type='application/json').status_code,400)
    def test_duplicate_catalog_ids_not_served(self):
        self.rows.append(copy.deepcopy(self.rows[0]));self.path.write_text(json.dumps(self.rows));self.client.raise_request_exception=False
        self.assertNotEqual(self.client.get('/api/clips').status_code,200)
    def test_media_path_escape_rejected(self):
        (self.root/'manifest.json').write_text(json.dumps({'clips':[dict(id='outside',creatorId='x',path='../outside.mp4')]}));self.assertEqual(self.client.get('/media/clips/outside').status_code,404)
    def test_media_serving_and_missing_id(self):
        p=self.root/'v.mp4';p.write_bytes(b'fake-video-test');(self.root/'manifest.json').write_text(json.dumps({'clips':[dict(id='x',creatorId='x',path='v.mp4')]}));r=self.client.get('/media/clips/x');self.assertEqual(r.status_code,200);self.assertEqual(b''.join(r.streaming_content),p.read_bytes());r.close();self.assertEqual(self.client.get('/media/clips/missing').status_code,404)
    def test_media_range_request(self):
        p=self.root/'v.mp4';p.write_bytes(b'0123456789');(self.root/'manifest.json').write_text(json.dumps({'clips':[dict(id='x',creatorId='x',path='v.mp4')]}));r=self.client.get('/media/clips/x',HTTP_RANGE='bytes=2-5');self.addCleanup(r.close);self.assertEqual(r.status_code,206);self.assertEqual(b''.join(r.streaming_content),b'2345')

    def test_media_range_open_suffix_and_invalid(self):
        p=self.root/'v.mp4'; p.write_bytes(b'0123456789')
        (self.root/'manifest.json').write_text(json.dumps({'clips':[dict(id='x',creatorId='x',path='v.mp4')]}))
        for header, body, content_range in [('bytes=7-',b'789','bytes 7-9/10'),('bytes=-3',b'789','bytes 7-9/10'),('bytes=8-99',b'89','bytes 8-9/10')]:
            with self.subTest(header=header):
                r=self.client.get('/media/clips/x',HTTP_RANGE=header);self.addCleanup(r.close)
                self.assertEqual(r.status_code,206); self.assertEqual(r['Content-Range'],content_range)
                self.assertEqual(int(r['Content-Length']),len(body));self.assertEqual(b''.join(r.streaming_content),body)
        for header in ['bytes=10-','bytes=8-2','bytes=-0']:
            r=self.client.get('/media/clips/x',HTTP_RANGE=header);self.assertEqual(r.status_code,416);self.assertEqual(r['Content-Range'],'bytes */10')

    def test_catalog_revision_detected_without_cache_clear(self):
        cid=self.create()
        self.rows[0]['caption']='revised without cache reset'
        self.path.write_text(json.dumps(self.rows))
        self.assertEqual(self.vote(cid,self.rows[0]['id'],'like').status_code,409)
        self.assertEqual(Vote.objects.count(),0)
