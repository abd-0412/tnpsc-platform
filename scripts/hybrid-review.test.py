import runpy
import unittest
from pathlib import Path
from fractions import Fraction

H=runpy.run_path(str(Path(__file__).with_name("hybrid-review.py")))


class HybridReview(unittest.TestCase):
    def test_duration_abstains_on_exceptions(self):
        for word in ["இலை","ஆடு","அஃது","வௌ","ஐயம்",""]:
            self.assertIsNone(H["duration"](word),word)
        self.assertEqual(H["duration"]("தமிழ்")[0],Fraction(5,2))
        self.assertEqual(H["duration"]("கண்ணதாசன்")[0],Fraction(6))

    def test_rule_match_and_wrong_key(self):
        q="'தமிழ்' என்னும் சொல்லின் மொத்த மாத்திரை அளவைக் கணக்கிடுக:"
        options={"A":"2 மாத்திரை","B":"2 1/2 மாத்திரை","C":"3 மாத்திரை","D":"4 மாத்திரை"}
        self.assertEqual(H["rule_check"](q,options,"B")["state"],"rule_match")
        self.assertEqual(H["rule_check"](q,options,"A")["candidate_keys"],["B"])
        options["A"]="2.5 மாத்திரை"
        self.assertEqual(H["rule_check"](q,options,"B")["state"],"rule_conflict")
        self.assertIsNone(H["rule_check"](q,dict(options,D="தெரியாது"),"B"))

    def test_safe_digits(self):
        q="தமிழ் எண்களின் கூட்டலைக் கணக்கிடுக: '௨ + ௩ = ?'"
        opts={"A":"௪","B":"௫","C":"௬","D":"௭"}
        self.assertEqual(H["rule_check"](q,opts,"B")["state"],"rule_match")
        self.assertIsNone(H["rule_check"](q.replace("௨","௧௰"),opts,"B"))
        self.assertEqual(H["rule_check"](q.replace("௨","௰"),opts,"B")["state"],"rule_conflict")

    def test_duplicate_identity_preserves_answer_text(self):
        def row(id,key,options):
            return dict(id=id,question="ஒரே கேள்வி",key=key,options=options,group="6-1")
        a=row("a","A",{"A":"மரம்","B":"மலை"})
        b=row("b","B",{"A":"மலை","B":"மரம்"})
        groups,_=H["duplicates"]([a,b])
        self.assertEqual(groups[0]["type"],"exact_same_answer")
        b["key"]="A"
        groups,_=H["duplicates"]([a,b])
        self.assertEqual(groups[0]["type"],"same_prompt_conflict")

    def test_lane_never_overwrites_prior_check(self):
        row=dict(prior_state="answer_checked",issues=["duplicate_option_text"],duplicate=None,rule=None,hold=None)
        self.assertEqual(H["review_lane"](row),"preserved_checked")
        row.update(prior_state="pending")
        self.assertEqual(H["review_lane"](row),"correction_first")
        row.update(issues=[],hold="manual hold",rule={"state":"rule_match"})
        self.assertEqual(H["review_lane"](row),"deep_review")

    def test_batches_deduplicate_evidence_and_mask_key(self):
        evidence={"ref":"p:1:0","file":"book.pdf","pdf":1,"text":"Example passage for checking answers"}
        rows=[dict(id=str(i),fingerprint=str(i),question="Question",options={"A":"One","B":"Two"},
                   kind="direct",key="A",lane="evidence_batch",group="6-1",unit=1,complex=False,evidence=[evidence]) for i in range(13)]
        batches=H["make_batches"](rows)
        self.assertEqual([len(b["questions"]) for b in batches],[12,1])
        self.assertEqual(len(batches[0]["evidence"]),1)
        self.assertNotIn("key",batches[0]["questions"][0])
        self.assertEqual(batches,H["make_batches"](rows))

    def test_proposals_cannot_fake_evidence_or_publish(self):
        item=dict(id="x",fingerprint="hash",question="Q",options={"A":"One","B":"Two"},refs=["p"])
        batch=dict(batch_id="batch",questions=[item],evidence=[dict(ref="p",text="Actual passage text")])
        rows={"x":dict(fingerprint="hash",key="A")}
        result=dict(id="x",fingerprint="hash",decision="supported",proposed_key="B",rationale="Reason",citations=[dict(ref="p",quote="Actual passage")])
        response=dict(batch_id="batch",results=[result])
        data=H["validate_proposal"](batch,response,rows)["results"][0]
        self.assertFalse(data["agreement"])
        self.assertEqual(data["status"],"proposal_pending_human_review")
        result["citations"][0]["quote"]="Invented passage"
        with self.assertRaises(ValueError):
            H["validate_proposal"](batch,response,rows)
        result.update(decision="insufficient",proposed_key=None,citations=[])
        self.assertIsNone(H["validate_proposal"](batch,response,rows)["results"][0]["agreement"])
        result["fingerprint"]="stale"
        with self.assertRaises(ValueError):
            H["validate_proposal"](batch,response,rows)

    def test_shared_packet_evidence_and_followup_report(self):
        item=dict(id="x",fingerprint="hash",question="Q",options={"A":"One","B":"Two"},refs=["p"])
        passage=dict(ref="shared",text="Relevant shared passage",file="book.pdf",pdf=3,printed=1,book_sha256="sha")
        batch=dict(batch_id="batch",scope=["evidence_batch","6-1",1],questions=[item],evidence=[passage])
        rows={"x":dict(fingerprint="hash",key="A")}
        result=dict(id="x",fingerprint="hash",decision="supported",proposed_key="B",rationale="Reason",citations=[dict(ref="shared",quote="Relevant shared passage")])
        entry=H["validate_proposal"](batch,dict(batch_id="batch",results=[result]),rows)
        report=H["proposal_report"]([batch],[entry])
        self.assertEqual(report[0]["review_state"],"proposed_key_correction")
        self.assertEqual(report[0]["sources"][0]["pdf"],3)
        result["citations"][0]["ref"]="outside-packet"
        with self.assertRaises(ValueError):
            H["validate_proposal"](batch,dict(batch_id="batch",results=[result]),rows)
        self.assertEqual(H["proposal_report"]([],[entry]),[])


if __name__=="__main__":
    unittest.main()
