import json
from unittest.mock import patch
from django.test import TestCase
from ml.catalog import ROOT,validate
from backend.models import Vote
from backend.views import catalog
import os
from ml.matching.fusion import rank

class Integration(TestCase):
    def setUp(self):
        env=patch.dict(os.environ, {"ROI_CATALOG":str(ROOT/"fixtures/processed/merged/catalog.json")})
        env.start()
        self.addCleanup(env.stop)
        catalog.cache_clear()
        self.addCleanup(catalog.cache_clear)
        self.brief=json.loads((ROOT/"fixtures/brief.json").read_text())
        self.rows=json.loads((ROOT/"fixtures/processed/merged/catalog.json").read_text())

    def send(self,path,data):
        return self.client.post("/api/"+path,data,content_type="application/json")

    def test_journey(self):
        validate("ClipList", self.client.get("/api/clips").json())
        response=self.send("campaigns",self.brief)
        self.assertEqual(response.status_code,201)
        first=response.json()
        validate("CampaignCreated",first)
        self.assertEqual(first["nextClipId"],"clip-001")
        def vote(cid,verdict):
            result=self.send("feedback",{"campaignId":first["campaignId"],"clipId":cid,"verdict":verdict})
            self.assertEqual(result.status_code,200)
            validate("FeedbackResult",result.json())
            return result.json()
        result=vote("clip-001","like")
        self.assertEqual(vote("clip-001","like"),result)
        self.assertEqual(Vote.objects.count(),1)
        result=vote("clip-001","pass")
        self.assertFalse(any("clip-001" in r["supportingClipIds"] for r in result["creatorRanking"]))
        vote("clip-002","pass")
        result=vote("clip-003","pass")
        self.assertIsNone(result["nextClipId"])
        self.assertEqual(result["creatorRanking"],[])

    def test_validation(self):
        self.assertEqual(self.send("campaigns",{}).status_code,400)
        self.assertEqual(self.send("feedback",{"clipId":"x","campaignId":"x","verdict":"pass"}).status_code,404)

    def test_visual_and_semantic_feedback(self):
        for i,row in enumerate(self.rows):
            row["visualEmbedding"]=[int(k==i) for k in range(768)]
            row["textEmbedding"]=row["visualEmbedding"] if i==0 else None
            row["traits"]["naturalLight"]=i/2
        result=rank(self.rows,self.brief,{"clip-003":"super"},[1]+[0]*767,[1]+[0]*767)
        validate("FeedbackResult",result)
        self.assertGreater(result["preferences"]["naturalLight"],0)
        self.assertIsNone(result["preferences"]["humor"])
        self.assertNotEqual(result["nextClipId"],"clip-003")
