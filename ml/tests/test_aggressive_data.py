"""Data integrity, merge failure atomicity, and offline Mistral response validation."""
import copy
import hashlib
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np
from jsonschema import ValidationError
from ml.catalog import validate, write_json, TRAITS
from ml.schemas import indexed, unit_vector
from ml.pipeline import process
from ml.cv_provenance import sha256_file
from ml.build_catalog import build
from ml.nlp import pipeline as nlp


def vector(i=0,dim=768):
    return [float(j==i) for j in range(dim)]

class MergeStress(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory();self.addCleanup(temp.cleanup);self.root=Path(temp.name)
        self.env=patch.dict(os.environ,{'ROI_ALLOW_MISSING_NLP':'0'});self.env.start();self.addCleanup(self.env.stop)
        self.entries=[]; self.cv=[]; self.creators=[]
        for i in range(3):
            cid=f'clip-{i}';owner=f'creator-{i}'; rel=f'videos/{i}.mp4';p=self.root/rel;p.parent.mkdir(exist_ok=True);p.write_bytes(b'placeholder'+bytes([i]))
            entry=dict(id=cid,creatorId=owner,path=rel);self.entries.append(entry)
            item=dict(clipId=cid,mediaUrl='/media/clips/'+cid,thumbnailUrl=None,caption='caption '+str(i))
            self.creators.append(dict(id=owner,displayName=owner,handle=owner,location=None,categories=['sport'],platforms=[dict(platform='reels',followers=None)],avatarUrl=None,portfolio=[item]))
            self.cv.append(dict(id=cid,creatorId=owner,visualEmbedding=vector(i),traits={k:0. if i==0 else .7 for k in TRAITS if k!='humor'}))
            stat=p.stat();key=hashlib.sha256(json.dumps([entry,item['caption'],stat.st_size,stat.st_mtime_ns]).encode()).hexdigest()
            self.write(f'processed/nlp/{cid}.json',dict(id=cid,creatorId=owner,sourceKey=key,traits={'humor':None if i==0 else .2},transcript='text',textModel='fixture',textEmbedding=vector(i,3)))
        self.sync();self.out=self.root/'processed/merged/catalog.json'
    def write(self,path,value): write_json(self.root/path,value)
    def read(self,path): return json.loads((self.root/path).read_text())
    def sync(self):
        self.write('manifest.json',{'clips':self.entries});self.write('creators.json',{'creators':self.creators});self.write('processed/cv/cv_results.json',{'clips':self.cv});self.write('processed/cv/run_report.json',dict(total=3,succeeded=3,errors=[], mediaSha256={e['id']:sha256_file(self.root/e['path']) for e in self.entries if (self.root/e['path']).is_file()}, resultsSha256=sha256_file(self.root/'processed/cv/cv_results.json')))
    def assert_rejected(self):
        self.out.parent.mkdir(parents=True,exist_ok=True);self.out.write_text('["previous catalog sentinel"]');old=self.out.read_bytes()
        with self.assertRaises((ValueError,ValidationError,KeyError,TypeError,OSError)):process(self.root,'merge')
        self.assertEqual(self.out.read_bytes(),old)
    def test_exact_merge_and_zero_vs_null(self):
        process(self.root,'merge');rows=json.loads(self.out.read_text());self.assertEqual(len(rows),3)
        self.assertEqual(rows[0]['traits']['fastCuts'],0);self.assertIsNone(rows[0]['traits']['humor']);self.assertEqual(rows[1]['traits']['humor'],.2)
        for row,cv in zip(rows,self.cv): self.assertEqual(row['visualEmbedding'],cv['visualEmbedding']);self.assertEqual(set(row['traits']),set(TRAITS))
    def test_cv_wrong_owner(self):self.cv[0]['creatorId']='wrong';self.sync();self.assert_rejected()
    def test_duplicate_manifest_id(self):self.entries.append(copy.deepcopy(self.entries[0]));self.sync();self.assert_rejected()
    def test_duplicate_cv_id(self):self.cv.append(copy.deepcopy(self.cv[0]));self.sync();self.assert_rejected()
    def test_extra_cv_record(self):self.cv.append(dict(self.cv[0],id='extra'));self.sync();self.assert_rejected()
    def test_missing_cv_record(self):self.cv.pop();self.sync();self.assert_rejected()
    def test_wrong_embedding_dimension(self):self.cv[0]['visualEmbedding']=vector(0,767);self.sync();self.assert_rejected()
    def test_unnormalized_embedding(self):self.cv[0]['visualEmbedding']=[2.]+[0.]*767;self.sync();self.assert_rejected()
    def test_boolean_trait(self):self.cv[0]['traits']['fastCuts']=True;self.sync();self.assert_rejected()
    def test_missing_trait(self):del self.cv[0]['traits']['fastCuts'];self.sync();self.assert_rejected()
    def test_extra_trait(self):self.cv[0]['traits']['humor']=.2;self.sync();self.assert_rejected()
    def test_stale_report(self):self.write('processed/cv/run_report.json',dict(total=3,succeeded=2,errors=[{'id':'clip-0'}]));self.assert_rejected()
    def test_duplicate_portfolio_clip(self):self.creators[1]['portfolio'].append(copy.deepcopy(self.creators[0]['portfolio'][0]));self.sync();self.assert_rejected()
    def test_duplicate_creator(self):self.creators.append(copy.deepcopy(self.creators[0]));self.sync();self.assert_rejected()
    def test_manifest_catalog_mismatch(self):self.creators.pop();self.sync();self.assert_rejected()
    def test_missing_video(self):(self.root/'videos/0.mp4').unlink();self.assert_rejected()
    def test_path_escape(self):self.entries[0]['path']='../../escape.mp4';self.sync();self.assert_rejected()
    def test_missing_nlp_strict(self):(self.root/'processed/nlp/clip-0.json').unlink();self.assert_rejected()
    def test_missing_nlp_explicit_opt_in(self):
        (self.root/'processed/nlp/clip-0.json').unlink()
        with patch.dict(os.environ,{'ROI_ALLOW_MISSING_NLP':'1'}):process(self.root,'merge')
        r=json.loads(self.out.read_text())[0];self.assertIsNone(r['transcript']);self.assertIsNone(r['traits']['humor']);self.assertIsNone(r['textEmbedding'])
    def test_empty_nlp_not_a_missing_record(self):self.write('processed/nlp/clip-0.json',{});self.assert_rejected()
    def test_stale_nlp_media_revision(self):(self.root/'videos/0.mp4').write_bytes(b'changed longer');self.assert_rejected()
    def test_stale_nlp_caption(self):self.creators[0]['portfolio'][0]['caption']='different caption';self.sync();self.assert_rejected()
    def mutate_nlp(self,**kwargs):
        path='processed/nlp/clip-0.json';r=self.read(path);r.update(kwargs);self.write(path,r)
    def test_nlp_wrong_owner(self):self.mutate_nlp(creatorId='wrong');self.assert_rejected()
    def test_nlp_wrong_clip(self):self.mutate_nlp(id='wrong');self.assert_rejected()
    def test_nlp_invalid_transcript(self):self.mutate_nlp(transcript=['not string']);self.assert_rejected()
    def test_nlp_invalid_humor(self):self.mutate_nlp(traits={'humor':1.2});self.assert_rejected()
    def test_nlp_extra_visual_trait(self):self.mutate_nlp(traits={'humor':.2,'fastCuts':.5});self.assert_rejected()
    def test_nlp_mixed_model(self):self.mutate_nlp(textModel='different');self.assert_rejected()
    def test_nlp_mixed_dim(self):self.mutate_nlp(textEmbedding=vector(0,4));self.assert_rejected()
    def test_nlp_nonunit_vector(self):self.mutate_nlp(textEmbedding=[0,0,0]);self.assert_rejected()
    def test_nlp_cache_valid_skips_requests(self):
        for i in range(3):
            p=f'processed/nlp/clip-{i}.json';r=self.read(p);r['models']=['voxtral-mini-latest','mistral-small-latest','mistral-embed'];r['textModel']=r['models'][2];self.write(p,r)
        with patch.dict(os.environ,{'ROI_ASR_MODEL':'voxtral-mini-latest','ROI_CHAT_MODEL':'mistral-small-latest','ROI_TEXT_MODEL':'mistral-embed'}),patch.object(nlp,'analyze') as analyze,patch.object(nlp,'embed') as embed:
            process(self.root,'nlp');analyze.assert_not_called();embed.assert_not_called()
    def test_nlp_cache_corrupt_payload_must_recover(self):
        models=['voxtral-mini-latest','mistral-small-latest','mistral-embed']
        for i in range(3):
            p=f'processed/nlp/clip-{i}.json';r=self.read(p);r['models']=models;r['textModel']=models[2]
            if i==0:del r['traits']
            self.write(p,r)
        with patch.dict(os.environ,dict(zip(['ROI_ASR_MODEL','ROI_CHAT_MODEL','ROI_TEXT_MODEL'],models))),patch.object(nlp,'analyze',return_value={'transcript':'fixed','traits':{'humor':.2}}) as analyze,patch.object(nlp,'embed',return_value=vector(0,3)):
            process(self.root,'nlp');self.assertEqual(analyze.call_count,1,'Incomplete NLP cache entry silently accepted')
    def test_absolute_in_root_path_rejected(self):
        self.entries[0]['path']=str(self.root/'videos/0.mp4');self.sync()
        (self.root/'processed/nlp/clip-0.json').unlink()
        with patch.dict(os.environ,{'ROI_ALLOW_MISSING_NLP':'1'}):self.assert_rejected()
    def test_cv_stale_media_rejected_in_cv_only_mode(self):
        for p in (self.root/'processed/nlp').glob('*.json'):p.unlink()
        (self.root/'videos/0.mp4').write_bytes(b'replaced after CV extraction')
        with patch.dict(os.environ,{'ROI_ALLOW_MISSING_NLP':'1'}):self.assert_rejected()

class ContractStress(unittest.TestCase):
    def test_numeric_nan_rejected(self):
        clip={'id':'a','creatorId':'b','traits':dict.fromkeys(TRAITS,0.)};clip['traits']['humor']=float('nan')
        with self.assertRaises((ValueError,ValidationError)):validate('Clip',clip)
    def test_no_extra_keys_in_public_clip(self):
        clip={'id':'a','creatorId':'b','traits':dict.fromkeys(TRAITS),'visualEmbedding':vector()}
        with self.assertRaises(ValidationError):validate('Clip',clip)
    def test_unit_vector_rejects_nonfinite_and_nonunit(self):
        for v in [[],[0,0],[1,1],[float('nan'),0],[float('inf'),0],[[1,0]]]:
            with self.assertRaises(ValueError):unit_vector(v)
    def test_indexed_duplicate_and_invalid_ids(self):
        for rows in [[{'id':'x'},{'id':'x'}],[{'id':''}],[{'id':4}],{}]:
            with self.assertRaises(ValueError):indexed(rows,'test')
    def test_atomic_json_preserves_previous_on_nan(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/'output.json';write_json(p,{'good':1});before=p.read_bytes()
            with self.assertRaises(ValueError):write_json(p,{'bad':float('nan')})
            self.assertEqual(p.read_bytes(),before)
    def test_failed_json_write_leaves_no_temporary_file(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/'output.json';write_json(p,{'good':1})
            with self.assertRaises(ValueError):write_json(p,{'bad':float('nan')})
            self.assertEqual(list(Path(t).iterdir()),[p],'Failed write leaked a temporary file')

class CatalogStress(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name);self.entries=[];self.report=[]
        for i in range(48):
            cid=f'clip-{i+2:03}';owner=f'creator-{i//4+2:03}';rel=f'videos/{i}.mp4';p=self.root/rel;p.parent.mkdir(exist_ok=True);p.write_bytes(b'fixture')
            entry=dict(id=cid,creatorId=owner,path=rel);self.entries.append(entry);self.report.append(dict(entry,status='downloaded',creatorHandle='user'+owner,categories=['sport'],caption='caption'))
    def build(self):
        write_json(self.root/'manifest.json',{'clips':self.entries});write_json(self.root/'reel_import_report.json',{'clips':self.report});return build(self.root)
    def test_complete_portfolio_mapping(self):
        result=self.build()['creators'];self.assertEqual(len(result),12);self.assertTrue(all(len(c['portfolio'])==4 for c in result));self.assertEqual({p['clipId'] for c in result for p in c['portfolio']},{e['id'] for e in self.entries})
    def test_failed_download_not_registered(self):self.report[0]['status']='failed';self.assertRaises(ValueError,self.build)
    def test_blank_caption(self):self.report[0]['caption']='   ';self.assertRaises(ValueError,self.build)
    def test_conflicting_handle(self):self.report[0]['creatorHandle']='wrong';self.assertRaises(ValueError,self.build)
    def test_test_reel_exclusion(self):self.entries[0]['id']='clip-001';self.report[0]['id']='clip-001';self.assertRaises(ValueError,self.build)
    def test_duplicate_media_path_rejected(self):
        self.entries[1]['path']=self.entries[0]['path'];self.report[1]['path']=self.entries[0]['path'];self.assertRaises(ValueError,self.build)

class NLPStress(unittest.TestCase):
    def setUp(self):
        env=patch.dict(os.environ,{'MISTRAL_API_KEY':'unit-test-not-a-real-key'});env.start();self.addCleanup(env.stop)
        p=patch.object(nlp.requests,'post');self.post=p.start();self.addCleanup(p.stop)
    def response(self,body):
        m=Mock();m.json.return_value=body;return m
    def chat(self,value):return self.response({'choices':[{'message':{'content':json.dumps({'humor':value})}}]})
    def test_no_audio_no_caption_no_api(self):
        with patch.object(nlp.subprocess,'check_output',return_value=''):
            self.assertEqual(nlp.analyze(Path('unused.mp4'),''),{'transcript':None,'traits':{'humor':None}});self.post.assert_not_called()
    def test_caption_only_keeps_zero(self):
        self.post.return_value=self.chat(0)
        with patch.object(nlp.subprocess,'check_output',return_value=''):self.assertEqual(nlp.analyze(Path('unused.mp4'),'caption')['traits']['humor'],0)
        self.assertEqual(self.post.call_count,1)
    def test_caption_only_null(self):
        self.post.return_value=self.chat(None)
        with patch.object(nlp.subprocess,'check_output',return_value=''):self.assertIsNone(nlp.analyze(Path('unused.mp4'),'caption')['traits']['humor'])
    def test_humor_corruption(self):
        for x in [-1,1.1,True,'0.5',[],float('nan')]:
            self.post.return_value=self.chat(x)
            with self.subTest(x=x),patch.object(nlp.subprocess,'check_output',return_value=''),self.assertRaises(ValueError):nlp.analyze(Path('unused.mp4'),'caption')
    def test_embed_normalization(self):self.post.return_value=self.response({'data':[{'embedding':[3,4]}]});np.testing.assert_allclose(nlp.embed('query','mock'),[.6,.8]);self.post.return_value.raise_for_status.assert_called_once()
    def test_embed_bad_vectors(self):
        for v in [[],[0,0],[float('inf')],[float('nan')],[[1,0]]]:
            self.post.return_value=self.response({'data':[{'embedding':v}]})
            with self.assertRaises(ValueError):nlp.embed('query','mock')
    def test_http_failure_propagates(self):
        import requests
        self.post.return_value.raise_for_status.side_effect=requests.HTTPError('429 mocked')
        with self.assertRaises(requests.HTTPError):nlp.embed('query','mock')
    def test_transcription_and_humor_full_mock(self):
        def fake_ffmpeg(args,**kwargs):Path(args[-1]).write_bytes(b'mock audio')
        self.post.side_effect=[self.response({'text':' spoken words '}),self.chat(.8)]
        with patch.object(nlp.subprocess,'check_output',return_value='0\n'),patch.object(nlp.subprocess,'run',side_effect=fake_ffmpeg):
            self.assertEqual(nlp.analyze(Path('unused.mp4'),'caption'),{'transcript':'spoken words','traits':{'humor':.8}})
        self.assertEqual(self.post.call_count,2)
