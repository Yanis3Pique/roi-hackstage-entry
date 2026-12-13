"""Prove migration uses existing cached bytes instead of blessing stale results."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from ml.catalog import TRAITS, write_json
from ml.cv_provenance import LEGACY_CONFIG, migrate, sha256_file
from ml.schemas import cv_index


class ProvenanceTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory(); self.addCleanup(temp.cleanup)
        self.root=Path(temp.name); self.out=self.root/'processed/cv'
        self.media=self.root/'video.mp4'; self.media.write_bytes(b'original video')
        self.entry={'id':'clip-002','creatorId':'creator-002','path':'video.mp4'}
        self.record={'id':'clip-002','creatorId':'creator-002','visualEmbedding':[1.]+[0.]*767,
                     'traits':{k:.5 for k in TRAITS if k!='humor'}}
        self.report={'total':1,'succeeded':1,'errors':[]}
        write_json(self.root/'manifest.json',{'clips':[self.entry]})
        write_json(self.out/'cv_results.json',{'clips':[self.record]})
        write_json(self.out/'run_report.json',self.report)
        digest=sha256_file(self.media)
        fingerprint=hashlib.sha256(json.dumps([LEGACY_CONFIG,self.entry['id'],self.entry['creatorId'],digest],sort_keys=True).encode()).hexdigest()
        self.cache=self.out/'.cache'/(fingerprint+'.json'); write_json(self.cache,self.record)

    def verify(self): return cv_index(self.root, {self.entry['id']:self.entry})
    def test_legacy_requires_proof_and_preserves_embeddings(self):
        with self.assertRaises(ValueError): self.verify()
        before=(self.out/'cv_results.json').read_bytes()
        migrate(self.root); migrate(self.root)
        self.assertEqual(self.verify()[self.entry['id']],self.record)
        self.assertEqual((self.out/'cv_results.json').read_bytes(),before)
    def test_stale_media_cannot_be_migrated(self):
        self.media.write_bytes(b'changed video')
        with self.assertRaises(ValueError): migrate(self.root)
        self.assertEqual(json.loads((self.out/'run_report.json').read_text()),self.report)
    def test_missing_cache_cannot_be_migrated(self):
        self.cache.unlink()
        with self.assertRaises(ValueError): migrate(self.root)
        self.assertEqual(json.loads((self.out/'run_report.json').read_text()),self.report)
    def test_changed_cache_cannot_be_migrated(self):
        write_json(self.cache,dict(self.record,traits={k:.1 for k in self.record['traits']}))
        with self.assertRaises(ValueError): migrate(self.root)
    def test_changed_media_after_migration_rejected(self):
        migrate(self.root); self.media.write_bytes(b'other video')
        with self.assertRaises(ValueError): self.verify()
    def test_changed_results_after_migration_rejected(self):
        migrate(self.root); write_json(self.out/'cv_results.json',{'clips':[dict(self.record,traits={k:.1 for k in self.record['traits']})]})
        with self.assertRaises(ValueError): self.verify()
