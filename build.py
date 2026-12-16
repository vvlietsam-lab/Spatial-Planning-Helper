"""Concatenate src/ into one self-contained index.html (no dependencies)."""
from pathlib import Path
SRC = Path(__file__).parent / "src"
ORDER = ["p0_archive_stub.js", "p2_readings.js", "p3_bank.js", "p2b_updates.js",
         "p9a_mid.js", "p9b_w6.js", "p9c_w7a.js", "p9d_w7b.js", "ex1.js", "ex2.js", "ex3.js", "ex4.js", "ext1.js", "ext2.js", "ext3.js", "ext4.js", "ext5.js", "ext6.js", "ext7.js", "games_data.js", "gq1.js", "gq2.js", "gq3.js", "gq4.js", "td1.js", "td2.js", "td3.js", "td4.js", "td5.js", "sl1.js", "sl2.js", "sl3.js", "sl4.js", "sl5.js", "sl6.js", "sl7.js", "sl8.js", "sl9.js", "mf1.js", "mf2.js", "mf3.js", "mf4.js", "hq1.js", "hq2.js", "hq3.js", "hq4.js", "hq5.js", "hq6.js", "hq7.js", "hq8.js", "aud1.js", "aud2.js", "aud3.js", "aud4.js", "aud5.js", "aud7.js", "fx1.js", "fx2.js", "sh1.js", "sh2.js", "p9z_merge.js", "bpt_w6c.js", "fog_v.js",
         "p4_consts.js", "p8_psc_data.js", "psc_s2.js", "psc_s3.js", "aud6.js", "psc_s4.js", "psc_s5.js", "psc_rec.js", "psc_nosynth.js", "pscg1.js", "pscq1.js", "pscq2.js", "psc_noread.js", "psc_games2.js", "soften.js", "p5_app.js", "p6_courses.js", "psc_s2b.js", "psc_exam.js", "psc_cases.js", "bpt_com.js", "bpt_final2.js", "fx_lima.js", "bpt_sheets.js", "bpt_sheets_view.js", "bpt_drills.js","bpt_drills_sig.js","bpt_link.js","bpt_sheets2.js", "bpt_lectures.js", "bpt_examples.js",
         "p11_games.js", "psc_games3.js", "p10_motion.js", "p7_studio.js", "k1000.js", "ct_core.js", "re_data.js", "re_data2.js", "re_data3.js", "re_data4.js", "arm_data.js", "arm_data2.js", "re_lect.js", "re_lect2.js", "arm_lect.js", "re_charts.js", "re_l3.js", "re_l4.js", "re_l5.js", "re_l6.js", "re_tools.js", "re_slides23.js", "re_ext4.js", "re_ext5.js", "re_ext6.js", "re_ext1.js", "re_ext2.js", "re_ext3.js", "re_ext7.js", "re_split.js", "re_audit.js", "re_l5s.js", "re_l46s.js", "re_sheets.js", "re_city.js", "re_cbre.js", "re_qfix.js", "re_qbank2.js", "ct_games.js", "xmas.js", "citystage.js", "scenes-re.js", "citylink.js"]
js = "\n".join((SRC / f).read_text(encoding="utf-8") for f in ORDER)
shell = (SRC / "p1_shell.html").read_text(encoding="utf-8")
Path(__file__).parent.joinpath("index.html").write_text(
    "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"></head><body>\n"
    + shell + "\n<script>\n" + js + "\n</script>\n</body></html>\n", encoding="utf-8")
Path(__file__).parent.joinpath("tools", "all.js").write_text(js, encoding="utf-8")  # used by tools/autogen*.js (gitignored)
print("index.html built")
