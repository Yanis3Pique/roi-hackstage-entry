"""CPU synthetic media, mocked encoder, cache and frame math tests."""
import importlib.util
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np
from ml.cv import video
from ml.cv.attributes import VisualAttributeExtractor, CV_TRAITS, SEMANTIC_TRAITS, _unit_rows

class AttributeStress(unittest.TestCase):
    def extractor(self):
        e=Mock(logit_scale=10.);a,b=np.eye(2,768);e.encode_text.return_value=np.tile(np.array([a,a,a,b,b,b]),(6,1));return VisualAttributeExtractor(e)
    def test_prompt_contrast_independent_oracle(self):
        e=self.extractor();a,b=np.eye(2,768);s=e.score_frames([a,b]);self.assertEqual(s.shape,(2,6));np.testing.assert_allclose(s[0],1/(1+np.exp(-10)),atol=1e-7);np.testing.assert_allclose(s[1],1/(1+np.exp(10)),atol=1e-7)
    def test_opening_max_and_global_mean(self):
        e=self.extractor();a,b=np.eye(2,768);r=e.extract([a,b,a],[True,True,False],[False,False,True],0.)
        self.assertEqual(set(r),set(CV_TRAITS));self.assertAlmostEqual(r['talksToCamera'],.5,places=6);self.assertGreater(r['productEarly'],.99);self.assertEqual(r['fastCuts'],0.)
    def test_missing_opening_and_cuts(self):
        r=self.extractor().extract([np.eye(1,768)[0]],[True],[False],None);self.assertIsNone(r['productEarly']);self.assertIsNone(r['fastCuts'])
    def test_bad_frame_masks(self):
        e=self.extractor();a=np.eye(1,768)
        for g,o in [([],[]),([False],[True]),([True],[True,False])]:
            with self.assertRaises(ValueError):e.extract(a,g,o)
    def test_invalid_cut_score(self):
        e=self.extractor();a=np.eye(1,768)
        for x in [-1,1.1,np.nan,np.inf]:
            with self.assertRaises(ValueError):e.extract(a,[True],[True],x)
    def test_bad_embeddings(self):
        for v in [np.ones((2,767)),np.zeros((2,768)),np.full((2,768),np.nan),np.ones(768)]:
            with self.assertRaises(ValueError):_unit_rows(v)
    def test_overflowing_finite_frame_vectors_rejected(self):
        with self.assertRaises(ValueError):_unit_rows(np.full((1,768),1e30,dtype=np.float32))

class VideoStress(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name);self.path=self.root/'test.mp4';self.path.touch()
    def test_invalid_global_count(self):
        with self.assertRaises(ValueError):video.sample_video(self.path,0)
    def test_missing_file(self):
        with self.assertRaises(FileNotFoundError):video.sample_video(self.root/'none.mp4')
    def test_bad_media_metadata_releases_capture(self):
        for fps in [0,float('nan'),-1]:
            cap=Mock();cap.isOpened.return_value=True;cap.get.side_effect=[fps,10]
            with patch.object(video.cv2,'VideoCapture',return_value=cap),self.assertRaises(ValueError):video.sample_video(self.path)
            cap.release.assert_called_once()
    def test_all_decode_failures_release_capture(self):
        cap=Mock();cap.isOpened.return_value=True;cap.get.side_effect=[25,100];cap.read.return_value=(False,None)
        with patch.object(video.cv2,'VideoCapture',return_value=cap),self.assertRaises(ValueError):video.sample_video(self.path)
        cap.release.assert_called_once()
    def test_cut_deduplication(self):
        result=Mock(returncode=0,stderr='pts_time:0.1 pts_time:0.11 pts_time:1.0 pts_time:1.05 pts_time:3.0')
        with patch.object(video.subprocess,'run',return_value=result):self.assertEqual(video.cut_rate(self.path,60),3)
    def test_ffmpeg_failure_is_missing_not_zero(self):
        with patch.object(video.subprocess,'run',return_value=Mock(returncode=1,stderr='failed')):self.assertIsNone(video.fast_cuts_score(self.path,3))
    def test_ffmpeg_timeout_is_missing(self):
        with patch.object(video.subprocess,'run',side_effect=subprocess.TimeoutExpired('ffmpeg',1)):self.assertIsNone(video.fast_cuts_score(self.path,3))
    def test_score_clipped_and_zero_retained(self):
        for rate,expected in [(0,0),(30,.5),(600,1)]:
            with patch.object(video,'cut_rate',return_value=rate):self.assertEqual(video.fast_cuts_score(self.path,1),expected)
    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg missing')
    def test_real_synthetic_media_sampling_and_cut(self):
        subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=black:s=160x96:r=10:d=2','-f','lavfi','-i','color=white:s=160x96:r=10:d=2','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0','-c:v','mpeg4','-threads','1',str(self.path)],check=True,timeout=20)
        imgs,t,g,e,d=video.sample_video(self.path);self.assertEqual(len(imgs),len(set(t)));self.assertEqual(int(g.sum()),12);self.assertEqual(int(e.sum()),4);self.assertEqual(len(imgs),14);self.assertAlmostEqual(d,4);self.assertAlmostEqual(video.cut_rate(self.path,d),15)
    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg missing')
    def test_real_short_clip_no_duplicate_frames(self):
        subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=black:s=64x64:r=10:d=0.2','-c:v','mpeg4','-threads','1',str(self.path)],check=True,timeout=20)
        imgs,t,g,e,d=video.sample_video(self.path);self.assertEqual(len(imgs),2);self.assertEqual(int(g.sum()),2);self.assertEqual(int(e.sum()),1)

@unittest.skipUnless(importlib.util.find_spec('transformers') and importlib.util.find_spec('torch'),'PyTorch/Transformers unavailable')
class CVCacheStress(unittest.TestCase):
    def setUp(self):
        from ml.cv import pipeline
        self.p=pipeline;t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name);self.media=self.root/'x.mp4';self.media.write_bytes(b'fake');self.row=dict(id='clip-x',creatorId='creator-x',path='x.mp4');self.write_manifest([self.row]);self.record=dict(id='clip-x',creatorId='creator-x',visualEmbedding=np.eye(1,768)[0].tolist(),traits=dict.fromkeys(CV_TRAITS,.5))
    def write_manifest(self,rows):(self.root/'manifest.json').write_text(json.dumps({'clips':rows}))
    def test_cache_hit_force_and_content_change(self):
        pipe=self.p.CVPipeline(device='cpu');
        with patch.object(pipe,'process_clip',return_value=self.record) as extract:
            self.assertEqual(pipe.run(self.root)[2],0);self.assertEqual(pipe.run(self.root)[2],1);self.assertEqual(extract.call_count,1)
            self.assertEqual(pipe.run(self.root,force=True)[2],0);self.media.write_bytes(b'new');self.assertEqual(pipe.run(self.root)[2],0);self.assertEqual(extract.call_count,3)
    def test_config_change_invalidates(self):
        for n in [12,32]:
            pipe=self.p.CVPipeline(device='cpu',global_frames=n)
            with patch.object(pipe,'process_clip',return_value=self.record):self.assertEqual(pipe.run(self.root)[2],0)
    def test_corrupted_cache_recomputed(self):
        pipe=self.p.CVPipeline(device='cpu')
        with patch.object(pipe,'process_clip',return_value=self.record) as extract:
            pipe.run(self.root);next((self.root/'processed/cv/.cache').glob('*.json')).write_text('{not json');self.assertEqual(pipe.run(self.root)[2],0);self.assertEqual(extract.call_count,2)
    def test_partial_measurements_not_cached(self):
        pipe=self.p.CVPipeline(device='cpu');self.record['traits']['fastCuts']=None
        with patch.object(pipe,'process_clip',return_value=self.record) as extract:
            pipe.run(self.root);self.assertEqual(pipe.run(self.root)[2],0);self.assertEqual(extract.call_count,2)
    def test_failed_current_run_excludes_stale_results(self):
        pipe=self.p.CVPipeline(device='cpu')
        with patch.object(pipe,'process_clip',return_value=self.record):pipe.run(self.root)
        with patch.object(pipe,'process_clip',side_effect=RuntimeError('test failure')):
            records,errors,hits=pipe.run(self.root,force=True);self.assertEqual(records,[]);self.assertEqual(len(errors),1)
        self.assertEqual(json.loads((self.root/'processed/cv/cv_results.json').read_text())['clips'],[])
    def test_manifest_duplicate_and_path_escape(self):
        for rows in [[self.row,self.row],[dict(self.row,path='../escape.mp4')],[dict(self.row,path=str(self.media))],[]]:
            self.write_manifest(rows)
            with self.assertRaises(ValueError):self.p.load_manifest(self.root)
    def test_record_validation(self):
        self.assertTrue(self.p._valid_record(self.record,self.row))
        for value in [False,-1,1.1,np.nan]:
            r=dict(self.record,traits=dict(self.record['traits'],fastCuts=value));self.assertFalse(self.p._valid_record(r,self.row))
    def test_encoder_aggregation_cancellation(self):
        from ml.cv.encoder import SigLIPEncoder
        q=np.eye(1,768)[0];np.testing.assert_allclose(SigLIPEncoder.aggregate_frames(np.stack([q,q])),q)
        with self.assertRaises(ValueError):SigLIPEncoder.aggregate_frames(np.stack([q,-q]))
    def test_encoder_normalize_rejects_zero_and_nan(self):
        from ml.cv.encoder import SigLIPEncoder
        import torch
        for x in [torch.zeros(1,768),torch.full((1,768),float('nan'))]:
            with self.subTest(x=x),self.assertRaises(ValueError):SigLIPEncoder._normalize(x)
