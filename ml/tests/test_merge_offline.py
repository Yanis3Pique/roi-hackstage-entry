import json
import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from ml.catalog import validate, TRAITS
from ml.pipeline import process
from ml.cv_provenance import sha256_file
from ml.matching.fusion import rank
from ml.matching.ranking import VisualRanker

class MergeOffline(unittest.TestCase):
    def test_merge_and_rank(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            def write(p,d):
                f=root/p; f.parent.mkdir(parents=True,exist_ok=True); f.write_text(json.dumps(d))
            entries=[]; profiles=[]; cv=[]
            for i in range(3):
                cid=f'clip-{i}'; owner=f'creator-{i}'; path=f'videos/{i}.mp4'
                f=root/path; f.parent.mkdir(exist_ok=True); f.write_bytes(b'fixture placeholder')
                e=dict(id=cid,creatorId=owner,path=path); entries.append(e)
                caption=f'football {i}'
                profiles.append(dict(id=owner,displayName=owner,handle=owner,location=None,categories=['sport'],platforms=[dict(platform='reels',followers=None)],avatarUrl=None,portfolio=[dict(clipId=cid,mediaUrl='/media/clips/'+cid,thumbnailUrl=None,caption=caption)]))
                vec=[float(j==i) for j in range(768)]
                cv.append(dict(id=cid,creatorId=owner,visualEmbedding=vec,traits={k:i/2 for k in TRAITS if k!='humor'}))
                st=f.stat(); key=hashlib.sha256(json.dumps([e,caption,st.st_size,st.st_mtime_ns]).encode()).hexdigest()
                write(f'processed/nlp/{cid}.json',dict(id=cid,creatorId=owner,sourceKey=key,traits={'humor':None if i==0 else .2},transcript='football',textModel='fixture',textEmbedding=[float(j==i) for j in range(3)]))
            write('manifest.json',{'clips':entries});write('creators.json',{'creators':profiles});write('processed/cv/cv_results.json',{'clips':cv});write('processed/cv/run_report.json',dict(total=3,succeeded=3,errors=[],mediaSha256={e['id']:sha256_file(root/e['path']) for e in entries},resultsSha256=sha256_file(root/'processed/cv/cv_results.json')))
            process(root,'merge')
            rows=json.loads((root/'processed/merged/catalog.json').read_text()); self.assertEqual(len(rows),3)
            self.assertIsNone(rows[0]['traits']['humor']); self.assertEqual(rows[1]['traits']['humor'],.2)
            q=[1]+[0]*767; brief={'title':'football','description':'training','categories':['sport']}
            votes={'clip-1':'like'}; engine=VisualRanker(q,rows);engine.vote('clip-1','like')
            with patch.dict('os.environ',{'ROI_FUSION_MODE':'visual'}):
                result=rank(rows,brief,votes,q);self.assertEqual(result,engine.feedback_result());validate('FeedbackResult',result)
                self.assertEqual(rank(rows,brief,{r['id']:'pass' for r in rows},q)['creatorRanking'],[])
            with patch.dict('os.environ',{'ROI_FUSION_MODE':'equal'}):
                validate('FeedbackResult',rank(rows,brief,votes,q,[1,0,0]))
            f=root/'processed/nlp/clip-0.json'; d=json.loads(f.read_text());d['creatorId']='wrong';f.write_text(json.dumps(d))
            with self.assertRaisesRegex(ValueError,'Stale features'):process(root,'merge')
    def test_fixture_contract(self):
        rows=json.loads(Path('fixtures/processed/merged/catalog.json').read_text())
        brief=json.loads(Path('fixtures/brief.json').read_text()); result=rank(rows,brief,{})
        self.assertEqual(result['nextClipId'],'clip-001');validate('FeedbackResult',result)
    def test_build_48_catalog(self):
        from ml.build_catalog import build
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder); (root/'videos').mkdir()
            rows = [
                dict(id=f'clip-{i+2:03}', creatorId=f'creator-{i//4:02}',
                     creatorHandle=f'creator_{i//4:02}', categories=['music'],
                     path=f'videos/clip-{i+2:03}.mp4')
                for i in range(48)
            ]
            for r in rows:
                (root/r['path']).write_bytes(b'fixture placeholder')
                r.update(status='downloaded',caption='test caption')
            (root/'manifest.json').write_text(json.dumps({'clips':[{k:r[k] for k in ('id','creatorId','path')} for r in rows]}))
            (root/'reel_import_report.json').write_text(json.dumps({'clips':rows}))
            result=build(root);self.assertEqual(len(result['creators']),12)
            self.assertTrue(all(len(c['portfolio'])==4 for c in result['creators']))
