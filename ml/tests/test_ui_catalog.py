import json
from django.test import TestCase
from ml.catalog import ROOT,validate

class FrontendCatalog(TestCase):
    def get_json(self,url):
        response=self.client.get(url)
        self.assertEqual(response.status_code,200)
        return json.loads(b"".join(response.streaming_content))

    def test_entire_frontend_journey(self):
        creators=self.get_json("/demo/creators.json")["creators"]
        catalog=self.client.get("/api/clips").json()
        validate("ClipList",catalog)
        owners={r["id"]:r["creatorId"] for r in catalog["clips"]}
        self.assertEqual(len(creators),24)
        self.assertEqual(len(owners),72)
        all_ids=set()
        for c in creators:
            validate("Creator",c)
            self.assertTrue(c["categories"])
            for p in c["portfolio"]:
                cid=p["clipId"]
                self.assertEqual(owners[cid],c["id"])
                self.assertNotIn(cid,all_ids)
                all_ids.add(cid)
                response=self.client.get(p["mediaUrl"])
                self.assertEqual(response.status_code,200)
                response.close()
        self.assertEqual(set(owners),all_ids)
        brief=self.get_json("/demo/brief.json")
        response=self.client.post("/api/campaigns",brief,content_type="application/json")
        self.assertEqual(response.status_code,201)
        first=response.json()
        validate("CampaignCreated",first)
        next_clip=first["nextClipId"]
        reviewed=set()
        while next_clip:
            self.assertNotIn(next_clip,reviewed)
            reviewed.add(next_clip)
            r=self.client.post("/api/feedback",{"campaignId":first["campaignId"],
                "clipId":next_clip,"verdict":"like"},content_type="application/json")
            self.assertEqual(r.status_code,200)
            result=r.json()
            validate("FeedbackResult",result)
            for row in result["creatorRanking"]:
                self.assertTrue(all(owners[cid]==row["creatorId"] for cid in row["supportingClipIds"]))
            next_clip=result["nextClipId"]
        self.assertEqual(len(reviewed),14)
