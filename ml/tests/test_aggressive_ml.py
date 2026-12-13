"""Deterministic stress tests; no GPU/model downloads/network or real data writes."""
import copy
import itertools
import json
import math
import random
import unittest
from unittest.mock import patch

import numpy as np
from ml.catalog import validate
from ml.matching.rocchio import update_query, upsert_feedback
from ml.matching.preferences import StylePreferences, TRAITS
from ml.matching.ranking import VisualRanker, percentile
from ml.matching.fusion import rank

Q = np.eye(1,768)[0]
BRIEF = {'title':'football', 'description':'training', 'categories':['sport']}
VERDICTS = {'pass':-1,'like':1,'super':2}

def unit(v):
    v = np.asarray(v, dtype=float)
    return v / np.linalg.norm(v)

def make_rows(n=48, seed=1212):
    rng=np.random.default_rng(seed)
    return [dict(id=f'clip-{i:03d}',creatorId=f'creator-{i//4:03d}',
                 visualEmbedding=unit(rng.normal(size=768)).tolist(),
                 traits={k:None if rng.random()<.2 else float(rng.random()) for k in TRAITS},
                 caption='football training' if i%2 else 'beauty',transcript=None,
                 categories=['sport'],textEmbedding=[1.,0.] if i%3==0 else None)
            for i in range(n)]

def oracle_query(q, vectors, votes):
    pos=[(unit(vectors[k]),VERDICTS[v]) for k,v in votes.items() if v!='pass']
    neg=[unit(vectors[k]) for k,v in votes.items() if v=='pass']
    result=unit(q)
    if pos: result=result+.75*sum(x*w for x,w in pos)/sum(w for _,w in pos)
    if neg: result=result-.25*sum(neg)/len(neg)
    return unit(result)

def oracle_prefs(rows,votes):
    result={}
    for key in TRAITS:
        known=[r['traits'][key] for r in rows if r['traits'][key] is not None]
        observed=[(r['traits'][key],VERDICTS[votes[r['id']]]) for r in rows
                  if r['id'] in votes and r['traits'][key] is not None]
        result[key]=(sum(w*(x-sum(known)/len(known)) for x,w in observed)/
                     (3+sum(abs(w) for x,w in observed))) if observed else None
    return result

class RocchioStress(unittest.TestCase):
    def test_weighted_centroids_exact(self):
        q,a,b,c=np.eye(4,768)
        result=update_query(q,{'a':a,'b':b,'c':c},{'a':'like','b':'super','c':'pass'})
        np.testing.assert_allclose(result,unit(q+.25*a+.5*b-.25*c),atol=1e-7)
    def test_random_oracle_100_trials(self):
        rng=np.random.default_rng(42)
        for trial in range(100):
            v={str(i):rng.normal(size=768)*rng.uniform(.01,100) for i in range(8)}
            q=rng.normal(size=768); before=q.copy(); snapshot=copy.deepcopy(v)
            votes={k:random.Random(trial*31+int(k)).choice(list(VERDICTS)) for k in v if rng.random()<.7}
            actual=update_query(q,v,votes)
            np.testing.assert_allclose(actual,oracle_query(q,v,votes),atol=1e-7)
            self.assertAlmostEqual(float(np.linalg.norm(actual)),1,places=6)
            np.testing.assert_array_equal(q,before)
            for k in v: np.testing.assert_array_equal(v[k],snapshot[k])
    def test_empty_and_only_pass_and_only_super(self):
        q,a=np.eye(2,768)
        for votes,expected in [({},q),({'a':'pass'},unit(q-.25*a)),({'a':'super'},unit(q+.75*a))]:
            np.testing.assert_allclose(update_query(q,{'a':a},votes),expected,atol=1e-7)
    def test_all_permutations_vote_order_invariance(self):
        q,*v=np.eye(5,768); vectors=dict(zip('abcd',v)); pairs=list(zip('abcd',['like','pass','super','like']))
        expected=update_query(q,vectors,dict(pairs))
        for p in itertools.permutations(pairs): np.testing.assert_array_equal(update_query(q,vectors,dict(p)),expected)
    def test_cancellation_keeps_anchor(self):
        np.testing.assert_array_equal(update_query(Q,{'x':-Q},{'x':'like'},beta=1),Q)
    def test_invalid_queries(self):
        for v in [[],[1]*767,[1]*769,np.zeros(768),np.full(768,np.nan),np.full(768,np.inf),np.ones((1,768))]:
            with self.subTest(shape=np.shape(v)),self.assertRaises(ValueError): update_query(v,{}, {})
    def test_invalid_coefficients(self):
        for x in [-1,np.nan,np.inf]:
            with self.subTest(x=x),self.assertRaises(ValueError): update_query(Q,{}, {}, beta=x)
    def test_invalid_vote_never_mutates(self):
        state={'a':'like'}
        for cid,v in [('a','LOVE'),('b','like'),('a',None),('a',True)]:
            with self.subTest(cid=cid,v=v),self.assertRaises(ValueError): upsert_feedback(state,cid,v,{'a'})
            self.assertEqual(state,{'a':'like'})
    def test_missing_or_corrupt_voted_embedding(self):
        for vectors in [{},{'x':np.zeros(768)},{'x':np.ones(767)}]:
            with self.assertRaises(ValueError): update_query(Q,vectors,{'x':'like'})

class PreferencesStress(unittest.TestCase):
    def test_missing_zero_and_neutral(self):
        rows=[{'id':'a','traits':{'humor':None,'fastCuts':0,'naturalLight':1}},
              {'id':'b','traits':{'humor':1,'fastCuts':0,'naturalLight':0}}]
        p=StylePreferences(rows)
        self.assertTrue(all(x is None for x in p.preferences({}).values()))
        w=p.preferences({'a':'super'}); self.assertIsNone(w['humor']); self.assertEqual(w['fastCuts'],0);self.assertAlmostEqual(w['naturalLight'],.2)
    def test_oracle_100_vote_sets(self):
        rows=make_rows(); p=StylePreferences(rows); rng=random.Random(12)
        for _ in range(100):
            votes={r['id']:rng.choice(list(VERDICTS)) for r in rows if rng.random()<.5}
            for k,v in oracle_prefs(rows,votes).items():
                actual=p.preferences(votes)[k]
                if v is None:self.assertIsNone(actual)
                else:self.assertAlmostEqual(actual,v,places=12); self.assertLessEqual(abs(actual),1)
    def test_all_missing_is_not_zero_evidence(self):
        p=StylePreferences([{'id':'a','traits':{}},{'id':'b','traits':{}}]); self.assertEqual(p.raw_scores({'a':'like'}),{'a':0.,'b':0.});self.assertTrue(all(x is None for x in p.preferences({'a':'like'}).values()))
    def test_invalid_traits(self):
        for value in [True,False,-.01,1.01,float('nan'),float('inf'),'0.5',[]]:
            with self.subTest(value=value),self.assertRaises(ValueError): StylePreferences([{'id':'a','traits':{'humor':value}}])
    def test_invalid_regularization(self):
        for x in [0,-1,float('nan'),float('inf')]:
            with self.assertRaises(ValueError): StylePreferences([],regularization=x)
    def test_duplicate_ids(self):
        r={'id':'a','traits':{}}
        with self.assertRaises(ValueError): StylePreferences([r,r])
    def test_invalid_feedback(self):
        p=StylePreferences([{'id':'a','traits':{}}])
        for votes in [{'b':'pass'},{'a':'unknown'}]:
            with self.assertRaises(ValueError):p.preferences(votes)

class RankingStress(unittest.TestCase):
    def test_percentile_ties_and_bounds(self):
        np.testing.assert_allclose(percentile([3,3,1,2]),[.75,.75,.125,.375]);self.assertEqual(len(percentile([])),0)
        for v in [[np.nan],[np.inf],[[1]]]:
            with self.assertRaises(ValueError): percentile(v)
    def test_all_81_verdict_combinations(self):
        rows=make_rows(4)
        for vs in itertools.product([None,*VERDICTS],repeat=4):
            e=VisualRanker(Q,rows); votes={r['id']:v for r,v in zip(rows,vs) if v is not None}
            for cid,v in votes.items():e.vote(cid,v)
            res=e.feedback_result();validate('FeedbackResult',res)
            self.assertEqual(res['nextClipId'] is None,len(votes)==4)
            self.assertNotIn(res['nextClipId'],votes)
            for row in res['creatorRanking']:
                self.assertLessEqual(len(row['supportingClipIds']),3)
                self.assertTrue(all(votes.get(c)!='pass' for c in row['supportingClipIds']))
            if all(v=='pass' for v in vs):self.assertEqual(res['creatorRanking'],[])
    def test_1000_mutations_replay_oracle(self):
        rows=make_rows(); e=VisualRanker(Q,rows); rng=random.Random(1024); latest={}
        for i in range(1000):
            cid=rng.choice(e.ids);v=rng.choice(list(VERDICTS)); e.vote(cid,v);latest[cid]=v
            if i%10==0 or i==999:
                fresh=VisualRanker(Q,rows)
                for c,d in reversed(list(latest.items())):fresh.vote(c,d)
                self.assertEqual(e.feedback_result(),fresh.feedback_result())
                self.assertEqual(e.feedback,latest)
    def test_top3_mean_excludes_rejected(self):
        rows=make_rows(8); e=VisualRanker(Q,rows); scores=dict(zip(e.ids,[.99,.9,.8,.1,.7,.6,.5,.4]));e.vote(e.ids[0],'pass')
        result=e.rank(scores); self.assertAlmostEqual(result[0]['score'],(.9+.8+.1)/3)
        self.assertEqual(result[0]['supportingClipIds'],list(e.ids[1:4]))
    def test_novelty_exact(self):
        rows=make_rows(3);rows[0]['visualEmbedding']=Q.tolist();rows[1]['visualEmbedding']=Q.tolist();rows[2]['visualEmbedding']=(-Q).tolist()
        e=VisualRanker(Q,rows); e.vote(e.ids[0],'like'); self.assertEqual(e.next_clip(dict(zip(e.ids,[1,.9,.6]))),e.ids[2])
    def test_full_deck_all_pass(self):
        e=VisualRanker(Q,make_rows()); seen=set()
        for _ in range(48):
            cid=e.next_clip();self.assertNotIn(cid,seen);seen.add(cid);e.vote(cid,'pass')
        self.assertEqual(len(seen),48);self.assertIsNone(e.next_clip());self.assertEqual(e.rank(),[])
    def test_campaign_isolation(self):
        rows=make_rows(); a=VisualRanker(Q,rows);b=VisualRanker(Q,rows); original=b.feedback_result();a.vote(a.ids[0],'super');self.assertEqual(b.feedback_result(),original)
    def test_empty_catalog(self):
        e=VisualRanker(Q,[]);validate('FeedbackResult',e.feedback_result());self.assertIsNone(e.next_clip());self.assertEqual(e.rank(),[])
    def test_invalid_fused_scores(self):
        e=VisualRanker(Q,make_rows(2));a,b=e.ids
        for scores in [{a:.5},{a:.5,b:.5,'extra':.5},{a:1.1,b:.5},{a:float('nan'),b:.5},{a:-.01,b:.5}]:
            with self.assertRaises(ValueError):e.rank(scores)
    def test_tied_catalog_order_is_deterministic(self):
        rows=make_rows(8)
        for r in rows:r['visualEmbedding']=Q.tolist()
        a=VisualRanker(Q,rows);b=VisualRanker(Q,list(reversed(rows)));self.assertEqual(a.feedback_result(),b.feedback_result())
    def test_5000_clip_catalog_smoke(self):
        vec=Q.tolist();rows=[dict(id=f'c{i:05}',creatorId=f'u{i//5:04}',visualEmbedding=vec,traits={}) for i in range(5000)]
        e=VisualRanker(Q,rows);res=e.feedback_result();self.assertEqual(len(res['creatorRanking']),1000);self.assertEqual(res['nextClipId'],'c00000');validate('FeedbackResult',res)

class FusionStress(unittest.TestCase):
    def test_visual_mode_exact_equivalence(self):
        rows=make_rows(); votes={r['id']:'like' for r in rows[:4]}; e=VisualRanker(Q,rows)
        for c,v in votes.items():e.vote(c,v)
        with patch.dict('os.environ',{'ROI_FUSION_MODE':'visual'}):self.assertEqual(rank(rows,BRIEF,votes,Q),e.feedback_result())
    def test_equal_fusion_numeric_oracle(self):
        rows=make_rows(3)
        for i,r in enumerate(rows):r['visualEmbedding']=np.eye(3,768)[i].tolist();r['textEmbedding']=[0,1] if i==0 else ([1,0] if i==1 else None)
        e=VisualRanker(Q,rows);s=e.post_scores();s[rows[0]['id']]=(s[rows[0]['id']]+.25)/2;s[rows[1]['id']]=(s[rows[1]['id']]+.75)/2
        with patch.dict('os.environ',{'ROI_FUSION_MODE':'equal'}):self.assertEqual(rank(rows,BRIEF,{},Q,[1,0]),e.feedback_result(s))
    def test_all_nlp_missing_falls_back_to_visual(self):
        rows=make_rows(8)
        for r in rows:r.update(textEmbedding=None,caption='',transcript=None)
        with patch.dict('os.environ',{'ROI_FUSION_MODE':'equal'}):self.assertEqual(rank(rows,BRIEF,{},Q,[1,0]),VisualRanker(Q,rows).feedback_result())
    def test_invalid_nlp_vectors(self):
        rows=make_rows(3)
        with patch.dict('os.environ',{'ROI_FUSION_MODE':'equal'}):
            for q in [[0,0],[float('nan'),0],[1,0,0],[[1,0]]]:
                with self.assertRaises(ValueError):rank(rows,BRIEF,{},Q,q)
    def test_invalid_fusion_mode(self):
        with patch.dict('os.environ',{'ROI_FUSION_MODE':'typo'}),self.assertRaises(ValueError):rank(make_rows(3),BRIEF,{},Q)
    def test_non_swipable_never_selected(self):
        rows=make_rows(8)
        for r in rows:r['swipable']=False
        self.assertIsNone(rank(rows,BRIEF,{},Q)['nextClipId'])
    def test_real_catalog_requires_visual_query(self):
        with self.assertRaises(ValueError):rank(make_rows(2),BRIEF,{})
