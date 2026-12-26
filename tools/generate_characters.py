#!/usr/bin/env python3
"""Generate seven-period ancient-style character sprite sheets (SVG) + roster JSON.

Outputs:
  assets/periods/<period>/characters.svg   human-readable sprite sheet (front + back views)
  assets/periods/<period>/characters.json  roster / atlas metadata for the game engine
  assets/characters/preview.html           interactive seven-period roster browser
  assets/manifest.json                     adds `characters` section + per-period asset paths

Only Python standard library + tools/char_art.py (shared renderer).
All figures follow historical costume research (see docs/SDD.md §10.8).
"""

import json
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from char_art import Fig, PAL, FONT_T, FONT_B, motif  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
STANDARD = "docs/SDD.md §10.8"

CANVAS_W, CANVAS_H = 2000, 1820
MARGIN = 70
COLS = 5
CELL_W, CELL_H = 372, 386
GRID_TOP = 214
SCALE = 0.80
ANCHOR_FRONT = 108
ANCHOR_BACK = 250

PERIODS = [
    {
        "id": "shanggu", "name": "上古时期", "yearRange": [None, -2070],
        "motif": "云雷纹", "motifId": "yunlei",
        "tagline": "麻布贯头 · 椎髻跣足 · 骨玉为饰",
        "basis": "仰韶、大汶口、良渚、红山、龙山、陶寺、二里头等考古材料",
    },
    {
        "id": "shangzhou", "name": "商周时期", "yearRange": [-2070, -221],
        "motif": "饕餮纹", "motifId": "taotie",
        "tagline": "上衣下裳 · 右衽蔽膝 · 冠冕佩玉",
        "basis": "殷墟妇好墓玉人、青铜胄、西周晋侯墓玉佩、曾侯乙墓、楚墓帛画与《周礼》",
    },
    {
        "id": "qinhan", "name": "秦汉时期", "yearRange": [-221, 220],
        "motif": "回纹", "motifId": "huiwen",
        "tagline": "曲裾深衣 · 直裾袍服 · 进贤武冠",
        "basis": "秦始皇陵兵马俑、马王堆汉墓、汉阳陵陶俑、杨家湾汉俑与《后汉书·舆服志》",
    },
    {
        "id": "weijin", "name": "魏晋时期", "yearRange": [220, 589],
        "motif": "卷草纹", "motifId": "juancao",
        "tagline": "褒衣博带 · 笼冠纶巾 · 间色裲裆",
        "basis": "竹林七贤砖画、顾恺之《女史箴图》《洛神赋图》、娄睿墓壁画与南北朝陶俑",
    },
    {
        "id": "suitang", "name": "隋唐时期", "yearRange": [589, 907],
        "motif": "宝相花", "motifId": "baoxiang",
        "tagline": "圆领袍幞头 · 齐胸襦裙 · 明光铠",
        "basis": "《步辇图》《簪花仕女图》《捣练图》、章怀太子墓壁画、唐三彩与唐代陶俑",
    },
    {
        "id": "songyuan", "name": "宋元时期", "yearRange": [907, 1368],
        "motif": "冰裂纹", "motifId": "binglie",
        "tagline": "圆领幞头 · 褙子百迭 · 质孙罟罟",
        "basis": "《清明上河图》《耕织图》、白沙宋墓壁画、黄升墓服饰、元墓壁画与《元史·舆服志》",
    },
    {
        "id": "ming", "name": "明朝时期", "yearRange": [1368, 1644],
        "motif": "方胜纹", "motifId": "fangsheng",
        "tagline": "乌纱补服 · 袄裙马面 · 曳撒罩甲",
        "basis": "定陵出土服饰、孔府旧藏、明人肖像、《明会典》与《明史·舆服志》",
    },
]

ROSTERS = {p["id"]: [] for p in PERIODS}

TAG_LABELS = {
    "clan": "宗族", "official": "从政", "martial": "从军", "farmer": "屯田",
    "merchant": "经商", "craft": "百工", "scholar": "士学", "faith": "僧道",
    "medicine": "医药", "women": "女眷", "child": "童蒙", "elder": "耆老",
    "common": "编户", "entertain": "伎乐", "hermit": "隐逸", "minority": "胡汉",
}


def c(slug, name, caption, tags, garment, source, **kw):
    return {"slug": slug, "name": name, "caption": caption, "tags": tags,
            "garment": garment, "source": source, **kw}


def build_char(pid, entry):
    ch = dict(entry)
    ch["id"] = f"{pid}_{ch['slug']}"
    return ch


ROSTERS["shanggu"] = [
    c("chief", "部落宗子", "披发束带·执钺", ["clan", "elder"], "麻布贯头衣、兽皮披肩、束发带", "良渚反山玉钺／濮阳西水坡蚌塑",
      gender="m", build="stocky", age="elder", hair="topknot", headscarf="cinnabar", beard="full",
      collar="flat", sleeve="wide", lower="robe", pattern="yunlei", belt="leather", outer="fur",
      shoes="boots", prop="yue", main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("shaman", "大巫·祭司", "披发跣足·执羽", ["faith", "clan"], "羽饰披发、赤色麻袍、兽皮披肩", "红山文化女神像／良渚神徽",
      gender="m", build="normal", hair="loose", beard="moustache", collar="cross", sleeve="wide",
      lower="robe", pattern="yunlei", belt="silk", outer="fur", shoes="bare", prop="yu",
      main="cinnabar", sub="ink", accent="gold", skin="ochre"),
    c("diviner", "卜人", "灼骨观兆·捧龟甲", ["faith", "elder"], "交领麻袍、椎髻、腰束丝带", "贾湖龟甲／二里头卜骨",
      gender="m", build="normal", age="elder", hair="bun", beard="long", collar="cross", sleeve="wide",
      lower="robe", pattern="yunlei", belt="silk", prop="jiagui", main="ink", sub="ochre",
      accent="cinnabar", skin="ochre"),
    c("farmer", "耜农", "椎髻跣足·扶耒", ["farmer", "common"], "贯头短衣、麻裤绑腿、草绳束腰", "河姆渡骨耜／仰韶粟作遗存",
      gender="m", build="normal", hair="bun", collar="flat", sleeve="narrow", length="knee",
      lower="pants", binded=True, shoes="bare", belt="cloth", prop="lei", main="ochre", sub="ink",
      accent="teal", skin="ochre"),
    c("rice_farmer", "稻农", "戴笠执锄·水田", ["farmer", "common"], "贯头短褐、麻裤、斗笠", "河姆渡炭化稻谷／良渚水田",
      gender="m", build="slender", hair="bun", headwear="douli", hatColor="ochre", collar="flat",
      sleeve="narrow", length="knee", lower="pants", shoes="bare", belt="none", prop="chu",
      main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("weaver", "织女", "纺轮系腰·理麻", ["craft", "women"], "交领麻襦、百褶麻裙、头巾", "仰韶陶纺轮／屈家岭陶纺轮",
      gender="f", build="slender", hair="bun_side", headscarf="teal", collar="cross", sleeve="wide",
      lower="pleat", skirtColor="teal", stripeColor="ochre", belt="silk", prop="suo",
      main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("potter", "制陶匠", "围裳拍泥·捧陶罐", ["craft", "common"], "交领短褐、围裳、头巾", "仰韶彩陶／龙山蛋壳黑陶",
      gender="m", build="stocky", hair="bun", headscarf="cinnabar", collar="flat", sleeve="narrow",
      lower="robe", apron=True, apronColor="ochre", apronMotif="yunlei", belt="cloth", prop="tao",
      main="ink", sub="ochre", accent="cinnabar", skin="ochre"),
    c("jade_maker", "琢玉匠", "围裳执锤·琢玉", ["craft", "common"], "交领短褐、皮围裳、束发", "良渚玉琮／红山玉龙",
      gender="m", build="normal", hair="bun", beard="moustache", collar="cross", sleeve="narrow",
      lower="robe", apron=True, apronColor="teal", apronMotif="yunlei", belt="leather", prop="chui",
      main="ink", sub="teal", accent="gold", skin="paper"),
    c("hunter", "猎人", "披皮负箭·张弓", ["common", "martial"], "兽皮披肩、交领短褐、绑腿皮靴", "半坡骨镞／阴山岩画围猎",
      gender="m", build="stocky", hair="loose", collar="cross_open", sleeve="narrow", lower="robe",
      belt="leather", binded=True, shoes="boots", outer="fur", backItem="quiver", prop="gong",
      main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("fisher", "渔父", "蓑衣斗笠·撑篙", ["common", "farmer"], "蓑衣、斗笠、交领短褐、麻裤", "跨湖桥独木舟／河姆渡船桨",
      gender="m", build="slender", hair="bun", headwear="douli", hatColor="ochre", collar="flat",
      sleeve="narrow", lower="robe", outer="suoyi", shoes="bare", belt="cloth", backItem="basket",
      prop="gao", main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("salt_gather", "采盐人", "负筐捧盐·池畔", ["common", "merchant"], "贯头短褐、麻裤、头巾", "山西解池盐湖／《说文》盐",
      gender="m", build="normal", hair="bun", headscarf="teal", collar="cross_open", sleeve="narrow",
      length="knee", lower="pants", shoes="bare", belt="cloth", backItem="basket", prop="lan",
      main="ochre", sub="teal", accent="gold", skin="ochre"),
    c("matron", "主母", "束发戴巾·提篮", ["women", "elder"], "交领麻袍、头巾、长裙", "半坡多人合葬墓／母系家族",
      gender="f", build="elder", hair="bun", headscarf="teal", earrings=True, collar="cross",
      sleeve="wide", lower="robe", belt="silk", prop="lan", main="teal", sub="ink", accent="gold",
      skin="ochre"),
    c("girl", "采集少女", "双髻短裙·提篮", ["women", "child", "common"], "交领短襦、及膝麻裙、双髻", "半坡儿童瓮棺葬／陶塑人像",
      gender="f", build="child", hair="child", collar="cross", sleeve="wide", length="knee",
      lower="pleat", skirtColor="cinnabar", shoes="bare", belt="none", prop="lan", main="ochre",
      sub="ink", accent="gold", skin="ochre"),
    c("boy", "牧童", "总角短褐·执杖", ["child", "common"], "贯头短褐、麻裤、跣足", "姜寨聚落遗址",
      gender="m", build="child", hair="child", collar="flat", sleeve="narrow", length="short",
      lower="pants", shoes="bare", belt="cloth", prop="zhang", main="teal", sub="ochre", accent="gold",
      skin="ochre"),
    c("old_farmer", "老农", "白须束发·抱禾", ["farmer", "elder"], "交领麻袍、头巾、长须", "陶寺古观象台／炭化粟",
      gender="m", build="elder", hair="bun", headscarf="teal", beard="long", collar="cross",
      sleeve="wide", lower="robe", belt="cloth", prop="shu", main="ochre", sub="ink", accent="teal",
      skin="ochre"),
    c("warrior", "石钺武士", "皮甲束带·执钺", ["martial", "clan"], "兽皮披肩、束带、绑腿皮靴", "濮阳西水坡蚌塑／良渚玉钺",
      gender="m", build="stocky", hair="topknot", headscarf="cinnabar", beard="moustache",
      collar="flat", sleeve="narrow", lower="robe", belt="leather", binded=True, shoes="boots",
      outer="fur", prop="fu", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("boatman", "舟子", "蓑衣斗笠·负囊", ["common", "merchant"], "蓑衣、斗笠、麻裤", "独木舟／河姆渡木桨",
      gender="m", build="normal", hair="bun", headwear="douli", hatColor="ochre", collar="flat",
      sleeve="narrow", lower="robe", outer="suoyi", shoes="bare", belt="cloth", backItem="bundle",
      prop="zhang", main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("priestess", "巫女", "披帛执羽·通神", ["faith", "women"], "交领长袍、大袖、披帛羽饰", "红山文化女神头像／大地湾地画",
      gender="f", build="normal", hair="bun_side", headscarf="cinnabar", huadian=True, earrings=True,
      collar="cross", sleeve="huge", lower="yisa", outer="pibo", drapeColor="cinnabar", belt="silk",
      prop="yu", main="ochre", sub="cinnabar", accent="gold", skin="paper"),
    c("dancer", "乐舞者", "披帛长裙·吹骨笛", ["entertain", "women"], "交领长袍、大袖、间色长裙、披帛", "马家窑舞蹈纹彩陶盆",
      gender="f", build="slender", hair="bun_side", headscarf="cinnabar", earrings=True, collar="cross",
      sleeve="huge", lower="pleat", skirtColor="cinnabar", stripeColor="ochre", outer="pibo",
      drapeColor="gold", belt="silk", prop="di", main="ochre", sub="cinnabar", accent="gold",
      skin="ochre"),
    c("village_elder", "族老", "长须拄杖·主祭", ["clan", "elder"], "交领麻袍、丝带束腰、长须", "良渚反山玉琮王／陶寺鼍鼓",
      gender="m", build="elder", hair="topknot", beard="long", collar="cross", sleeve="wide",
      lower="robe", pattern="yunlei", belt="silk", prop="zhang", main="ochre", sub="ink",
      accent="cinnabar", skin="ochre"),
]

ROSTERS["shangzhou"] = [
    c("lord", "诸侯国君", "玄衣纁裳·冕旒执圭", ["clan", "official"], "冕冠、玄衣纁裳、蔽膝、佩玉", "《周礼·春官·司服》／西周晋侯墓玉人",
      gender="m", build="elder", hair="topknot", headwear="mianguan", hatColor="ink",
      beard="three", collar="cross", sleeve="huge", lower="robe", main="ink", skirtColor="cinnabar",
      mask=None, pattern="taotie", bandh=12, apron=True, apronColor="cinnabar", apronMotif="taotie",
      belt="jade", prop="gui", accent="gold", trim="gold", sub="cinnabar", skin="paper", h=266),
    c("minister", "卿大夫", "玄冠锦衣·执笏", ["official", "clan"], "玄冠、交领宽袖袍、蔽膝、玉佩", "毛公鼎／《周礼》六卿",
      gender="m", build="normal", hair="topknot", headwear="guan", hatColor="ink", beard="three",
      collar="cross", sleeve="wide", lower="robe", pattern="taotie", apron=True, apronColor="cinnabar",
      apronMotif="taotie", belt="jade", prop="hu", main="teal", sub="ink", accent="gold", skin="paper"),
    c("shi", "士人", "戴巾执简·诵诗", ["scholar", "common"], "巾帻、交领宽袖袍、束丝带", "郭店楚简／《论语》",
      gender="m", build="normal", hair="topknot", headwear="jin", hatColor="ink", collar="cross",
      sleeve="wide", lower="robe", pattern="taotie", belt="silk", prop="chujian", main="ochre",
      sub="ink", accent="teal", skin="ochre"),
    c("diviner", "贞人卜官", "灼甲问卜·捧龟", ["faith", "elder"], "巾帻、交领长袍、长须", "殷墟 YH127 卜甲／妇好墓",
      gender="m", build="elder", hair="topknot", headwear="jin", hatColor="ink",
      beard="long", collar="cross", sleeve="wide", lower="robe", pattern="yunlei", belt="silk",
      prop="jiagui", main="ink", sub="ochre", accent="cinnabar", skin="ochre"),
    c("bronze_smith", "青铜匠", "围裳执锤·铸鼎", ["craft", "common"], "交领短褐、皮围裳、束发", "侯马铸铜遗址／曾侯乙尊盘",
      gender="m", build="stocky", hair="topknot", collar="cross", sleeve="narrow", lower="robe",
      apron=True, apronColor="ochre", apronMotif="taotie", belt="cloth", prop="chui", main="ink",
      sub="ochre", accent="gold", skin="ochre"),
    c("field_farmer", "井田农夫", "戴笠扶耒·井田", ["farmer", "common"], "短褐、麻裤绑腿、斗笠、跣足", "井田制／《孟子·滕文公上》",
      gender="m", build="normal", hair="topknot", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", length="knee", lower="pants", binded=True, shoes="bare", belt="cloth",
      prop="lei", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("mulberry_girl", "采桑女", "提篮采桑·襦裙", ["women", "farmer"], "交领襦、长裙、头巾", "《诗经·豳风·七月》／战国采桑纹铜壶",
      gender="f", build="slender", hair="bun_side", headscarf="teal", earrings=True, collar="cross",
      sleeve="wide", lower="pleat", skirtColor="teal", stripeColor="ochre", belt="silk", prop="lan",
      main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("silk_weaver", "织帛女", "理梭织帛·襦裙", ["craft", "women"], "交领襦、大袖、长裙、丝带", "《考工记》／楚墓丝织品",
      gender="f", build="normal", hair="bun", earrings=True, collar="cross", sleeve="wide",
      lower="pleat", skirtColor="cinnabar", stripeColor="ochre", belt="silk", prop="suo",
      main="ochre", sub="ink", accent="gold", skin="paper"),
    c("noblewoman", "贵族女子", "高髻长裙·执器", ["women", "clan"], "高髻、交领大袖、杂裾长裙、玉佩", "战国楚墓帛画／曾侯乙墓漆画",
      gender="f", build="slender", hair="high", earrings=True, collar="cross", sleeve="huge",
      lower="yisa", skirtColor="cinnabar", belt="jade", prop="di", main="teal", sub="ink",
      accent="gold", trim="gold", skin="paper"),
    c("shaman_zhou", "巫祝", "披发执铃·降神", ["faith", "clan"], "披发、交领大袖袍、兽皮披肩", "甲骨文「巫」／《周礼·春官》",
      gender="m", build="normal", hair="loose", headscarf="cinnabar", beard="moustache", collar="cross",
      sleeve="huge", lower="robe", pattern="taotie", outer="fur", belt="silk", prop="ling",
      main="cinnabar", sub="ink", accent="gold", skin="ochre"),
    c("armor_infantry", "甲士", "皮甲执戈·负箭", ["martial", "common"], "小冠、皮甲、绑腿、皮靴", "殷墟青铜胄／西周车马坑",
      gender="m", build="stocky", hair="topknot", headwear="guan", hatColor="ink", beard="moustache",
      collar="cross", sleeve="narrow", lower="armor_legs", armor="zha", boots=True, boot="ink",
      belt="leather", prop="ge", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("charioteer", "车右·驭手", "皮甲执鞭·负箭", ["martial", "common"], "小冠、皮甲、绑腿、皮靴", "秦陵铜车马／西周战车",
      gender="m", build="normal", hair="topknot", headwear="guan", hatColor="ink", beard="moustache",
      collar="cross", sleeve="narrow", lower="armor_legs", armor="zha", boots=True, boot="ink",
      belt="leather", backItem="quiver", prop="bianzi", main="ink", sub="teal", accent="gold",
      skin="ochre"),
    c("archer", "射士", "张弓负矢·短打", ["martial", "common"], "巾帻、交领短褐、绑腿皮靴", "曾侯乙墓漆衣箱射猎纹／《周礼》射礼",
      gender="m", build="slender", hair="topknot", headwear="jin", hatColor="ink", collar="cross_open",
      sleeve="narrow", lower="robe", binded=True, shoes="boots", belt="leather", backItem="quiver",
      prop="gong", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("musician", "乐师", "撞钟击磬·执槌", ["entertain", "official"], "巾帻、交领宽袖袍、丝带", "曾侯乙编钟／《周礼·春官》",
      gender="m", build="normal", hair="topknot", headwear="jin", hatColor="ink", collar="cross",
      sleeve="wide", lower="robe", pattern="taotie", belt="silk", prop="zhongchui", main="cinnabar",
      sub="ink", accent="gold", skin="paper"),
    c("merchant", "行商", "负囊持贝·贩货", ["merchant", "common"], "巾帻、交领短袍、革带、行囊", "殷墟海贝／妇好墓货贝",
      gender="m", build="stocky", hair="topknot", headwear="jin", hatColor="ink", beard="moustache",
      collar="cross", sleeve="narrow", lower="robe", belt="leather", backItem="bundle", prop="bei",
      main="teal", sub="ink", accent="gold", skin="ochre"),
    c("potter_zhou", "陶工", "戴笠围裳·捧陶罐", ["craft", "common"], "斗笠、交领短褐、围裳", "二里头陶窑／殷墟陶范",
      gender="m", build="normal", hair="topknot", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", lower="robe", apron=True, apronColor="ochre", apronMotif="taotie",
      belt="cloth", prop="tao", main="ochre", sub="ink", accent="cinnabar", skin="ochre"),
    c("lady", "诸侯夫人", "高髻礼服·执圭", ["women", "clan"], "高髻、交领大袖礼服、玉佩、长裙", "晋侯夫人墓玉组佩／《周礼》命妇",
      gender="f", build="normal", hair="high", earrings=True, collar="cross", sleeve="huge",
      lower="robe", pattern="taotie", skirtColor="cinnabar", belt="jade", prop="gui", main="ink",
      sub="cinnabar", accent="gold", trim="gold", skin="paper"),
    c("village_elder", "乡老", "长须拄杖·主乡饮", ["clan", "elder"], "巾帻、交领宽袖袍、长须", "《诗经·豳风·七月》",
      gender="m", build="elder", hair="topknot", headwear="jin", hatColor="ink", beard="long",
      collar="cross", sleeve="wide", lower="robe", belt="silk", prop="zhang", main="ochre", sub="ink",
      accent="teal", skin="ochre"),
    c("child_student", "童蒙", "总角执简·习诵", ["child", "scholar"], "总角、交领小袍、束带", "《礼记·内则》",
      gender="m", build="child", hair="child", collar="cross", sleeve="wide", length="knee",
      lower="robe", prop="chujian", main="teal", sub="ink", accent="gold", skin="paper"),
    c("garrison", "戍卒", "皮甲执矛·戍边", ["martial", "common"], "头巾、皮甲、绑腿、皮靴", "《诗经·小雅·采薇》／西周戍卒",
      gender="m", build="normal", hair="topknot", headscarf="teal", collar="cross", sleeve="narrow",
      lower="armor_legs", armor="zha", boots=True, boot="ink", belt="leather", backItem="quiver",
      prop="mao", main="ink", sub="ochre", accent="gold", skin="ochre"),
]

ROSTERS["qinhan"] = [
    c("clan_elder", "乡三老", "长须拄杖·主乡约", ["clan", "elder"], "幅巾、交领宽袖袍、长须、鸠杖", "《汉书·百官公卿表》乡三老",
      gender="m", build="elder", hair="bun", headwear="jin", hatColor="ink", beard="long", collar="cross",
      sleeve="wide", lower="robe", pattern="huiwen", belt="silk", prop="zhang", main="ochre", sub="ink",
      accent="teal", skin="ochre"),
    c("magistrate", "县令·文官", "进贤冠·执笏", ["official", "clan"], "进贤冠、交领宽袖袍、革带", "汉阳陵陶俑／《后汉书·舆服志》",
      gender="m", build="normal", hair="topknot", headwear="jinxian", hatColor="ink", beard="three",
      collar="cross", sleeve="wide", lower="robe", pattern="huiwen", belt="jade", prop="hu",
      main="teal", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("officer", "校尉·武官", "武冠·札甲佩剑", ["martial", "official"], "武冠、札甲、绑腿、佩剑", "杨家湾汉俑／《后汉书·舆服志》武冠",
      gender="m", build="stocky", hair="topknot", headwear="wuguan", hatColor="ink", beard="full",
      collar="cross", sleeve="wide", lower="armor_legs", armor="zha", boots=True, boot="ink",
      belt="leather", prop="jian", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("general_qin", "将军俑", "鱼鳞甲·按剑而立", ["martial", "clan"], "小冠、鱼鳞札甲、绑腿、皮靴", "秦始皇帝陵兵马俑一号坑",
      gender="m", build="stocky", hair="topknot", headwear="wuguan", hatColor="ink", beard="moustache",
      collar="cross", sleeve="wide", lower="armor_legs", armor="zha", boots=True, boot="ink",
      belt="leather", prop="jian", main="ink", sub="ochre", accent="gold", skin="ochre"),
    c("archer_qin", "弩兵俑", "偏髻短甲·张弓", ["martial", "common"], "偏髻、短甲、绑腿、皮靴", "秦陵兵马俑二号坑跪射俑",
      gender="m", build="normal", hair="bun_side", beard="moustache", collar="cross", sleeve="narrow",
      lower="armor_legs", armor="zha", boots=True, boot="ink", belt="leather", binded=True,
      backItem="quiver", prop="gong", main="ink", sub="teal", accent="gold", skin="ochre"),
    c("infantry", "材官·步卒", "偏髻短甲·执矛", ["martial", "common"], "偏髻、交领短袍、扎甲、绑腿", "兵马俑军吏俑／汉画像砖",
      gender="m", build="normal", hair="bun_side", collar="cross", sleeve="narrow", lower="armor_legs",
      armor="zha", boots=True, boot="ink", binded=True, belt="leather", prop="mao", main="ink",
      sub="ochre", accent="gold", skin="ochre"),
    c("scholar", "太学生", "进贤冠·抱经卷", ["scholar", "clan"], "进贤冠、交领宽袖袍、丝带", "汉代太学／熹平石经",
      gender="m", build="slender", hair="topknot", headwear="jinxian", hatColor="ink", collar="cross",
      sleeve="wide", lower="robe", pattern="huiwen", belt="silk", prop="juan", main="ochre", sub="ink",
      accent="teal", skin="paper"),
    c("lady_quju", "曲裾贵妇", "曲裾深衣·执团扇", ["women", "clan"], "高髻、交领曲裾深衣、三重衣、纨扇", "马王堆一号汉墓帛画／《后汉书·舆服志》",
      gender="f", build="slender", hair="high", earrings=True, collar="cross", sleeve="wide",
      lower="robe", pattern="huiwen", belt="silk", prop="tuan", main="cinnabar", sub="ink",
      accent="gold", trim="gold", shirtColor="teal", skin="paper"),
    c("maid_quju", "曲裾侍女", "曲裾深衣·捧托盘", ["women", "common"], "低髻、交领曲裾、窄袖、托盘", "马王堆一号汉墓着衣木俑",
      gender="f", build="normal", hair="bun_side", collar="cross", sleeve="wide", lower="robe",
      belt="silk", prop="pan", main="teal", sub="ink", accent="gold", skin="ochre"),
    c("farmer_daitian", "代田农夫", "戴笠扶耒·代田", ["farmer", "common"], "斗笠、交领短褐、麻裤绑腿", "赵过代田法／居延汉简",
      gender="m", build="normal", hair="bun", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", length="knee", lower="pants", binded=True, shoes="bare", belt="cloth",
      prop="lei", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("weaver_han", "织女·提花", "理梭织锦·长裙", ["craft", "women"], "低髻、交领襦、长裙、丝带", "马王堆素纱襌衣／老官山提花机模型",
      gender="f", build="normal", hair="bun_side", collar="cross", sleeve="wide", lower="pleat",
      skirtColor="ochre", stripeColor="teal", belt="silk", prop="suo", main="teal", sub="ink",
      accent="gold", skin="ochre"),
    c("silk_merchant", "丝路商贾", "束发负囊·持钱串", ["merchant", "common"], "幅巾、交领长袍、革带、行囊", "张骞通西域／尼雅「五星出东方」锦",
      gender="m", build="stocky", hair="topknot", headwear="jin", hatColor="ink", beard="moustache",
      collar="cross", sleeve="wide", lower="robe", pattern="huiwen", belt="leather", backItem="bundle",
      prop="quan", main="teal", sub="ink", accent="gold", skin="ochre"),
    c("physician", "医者·方士", "负药葫芦·提药箱", ["medicine", "common"], "幅巾、交领宽袖袍、药葫芦、药箱", "马王堆医简／《黄帝内经》",
      gender="m", build="normal", hair="topknot", headwear="jin", hatColor="ochre", beard="three",
      collar="cross", sleeve="wide", lower="robe", belt="silk", backItem="gourd", prop="yuhan",
      main="ochre", sub="ink", accent="teal", skin="paper"),
    c("alchemist", "方士·炼丹", "竹冠长须·持罗盘", ["faith", "elder"], "竹冠、交领大袖袍、长须", "《史记·封禅书》／汉画像石",
      gender="m", build="normal", age="elder", hair="topknot", headwear="zhu_hat", hatColor="ink",
      beard="long", collar="cross", sleeve="huge", lower="robe", belt="silk", prop="luopan",
      main="ink", sub="ochre", accent="cinnabar", skin="paper"),
    c("recluse", "隐士·耕读", "竹冠执杖·宽袍", ["hermit", "scholar"], "竹冠、交领大袖袍、长须", "严光／梁鸿事见《后汉书·逸民列传》",
      gender="m", build="elder", hair="bun", headwear="zhu_hat", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", belt="silk", prop="zhang", main="ochre",
      sub="ink", accent="teal", skin="paper"),
    c("swordsman", "游侠·剑客", "头巾劲装·佩剑", ["martial", "common"], "头巾、交领窄袖短袍、革带、皮靴", "《史记·游侠列传》／汉画像砖",
      gender="m", build="normal", hair="bun_side", headscarf="cinnabar", collar="cross",
      sleeve="narrow", lower="robe", belt="leather", binded=True, shoes="boots", outer="fur",
      prop="jian", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("frontier_soldier", "戍边卒", "偏髻披甲·持矛负矢", ["martial", "common"], "偏髻、札甲、绑腿、皮靴、箭囊", "居延汉简／汉代烽燧遗址",
      gender="m", build="normal", hair="bun_side", collar="cross", sleeve="narrow", lower="armor_legs",
      armor="zha", boots=True, boot="ink", binded=True, belt="leather", backItem="quiver",
      prop="mao", main="ink", sub="ochre", accent="gold", skin="ochre"),
    c("mulberry_han", "采桑女", "头巾短襦·提篮", ["women", "farmer"], "头巾、交领短襦、长裙、提篮", "汉画像砖采桑图",
      gender="f", build="normal", hair="bun_side", headscarf="teal", collar="cross", sleeve="narrow",
      lower="pleat", skirtColor="teal", stripeColor="ochre", belt="silk", prop="lan", main="ochre",
      sub="ink", accent="gold", skin="ochre"),
    c("child_han", "蒙童", "总角短袍·执简", ["child", "scholar"], "总角、交领小袍、丝带", "汉代儿童俑／《急就篇》",
      gender="m", build="child", hair="child", collar="cross", sleeve="wide", length="knee",
      lower="robe", prop="chujian", main="teal", sub="ink", accent="gold", skin="paper"),
    c("old_woman", "老妪", "头巾拄杖·提篮", ["women", "elder"], "头巾、交领宽袖袍、长裙、竹杖", "汉阳陵陶俑／马王堆老妇俑",
      gender="f", build="elder", hair="bun_side", headscarf="ochre", collar="cross", sleeve="wide",
      lower="robe", belt="silk", prop="zhang", main="ochre", sub="ink", accent="teal", skin="ochre"),
]

ROSTERS["weijin"] = [
    c("clan_head", "士族宗长", "幅巾宽袍·执麈尾", ["clan", "elder"], "幅巾、交领大袖袍、丝带、麈尾", "竹林七贤砖画／《世说新语》",
      gender="m", build="elder", hair="bun", headwear="jin", hatColor="ink", beard="long", collar="cross",
      sleeve="huge", lower="robe", pattern="juancao", belt="silk", prop="fuchen", main="ochre",
      sub="ink", accent="teal", skin="paper"),
    c("scholar_wei", "竹林名士", "纶巾宽袍·披鹤氅", ["scholar", "clan"], "纶巾、交领大袖衫、鹤氅、丝带", "南京西善桥竹林七贤砖画",
      gender="m", build="slender", hair="topknot", headwear="lunjin", hatColor="ink", beard="three",
      collar="cross_open", sleeve="huge", lower="robe", pattern="juancao", outer="daxiushan",
      outerColor="paper", belt="silk", prop="fuchen", main="teal", sub="ink", accent="gold", skin="paper"),
    c("official_longguan", "笼冠文官", "笼冠大袖·执笏", ["official", "clan"], "漆纱笼冠、交领大袖袍、玉带", "《隋书·礼仪志》笼冠／北魏陶俑",
      gender="m", build="normal", hair="topknot", headwear="longguan", hatColor="ink", beard="three",
      collar="cross", sleeve="huge", lower="robe", pattern="juancao", belt="jade", prop="hu",
      main="cinnabar", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("general_liangdang", "裲裆铠武将", "武冠·裲裆铠·持矛", ["martial", "official"], "武冠、裲裆铠、袴褶、皮靴", "南京出土陶俑／《南史》",
      gender="m", build="stocky", hair="topknot", headwear="wuguan", hatColor="ink", beard="full",
      collar="cross", sleeve="wide", lower="armor_legs", armor="liangdang", boots=True, boot="ink",
      belt="leather", prop="mao", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("soldier_kuzhe", "袴褶士卒", "头巾袴褶·负矢张弓", ["martial", "common"], "头巾、交领窄袖、宽袴、绑腿", "北魏陶俑／《晋书·舆服志》",
      gender="m", build="normal", hair="bun", headscarf="cinnabar", collar="cross", sleeve="narrow",
      lower="armor_legs", armor="liangdang", boots=True, boot="ink", binded=True, belt="leather",
      backItem="quiver", prop="gong", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("northern_warrior", "北朝武士", "毡帽狐裘·札甲环刀", ["martial", "minority"], "毡帽、翻领胡服、兽皮披肩、札甲", "娄睿墓壁画／北朝陶俑",
      gender="m", build="stocky", hair="topknot", headwear="zhanmao", hatColor="ink", beard="full",
      collar="lapel", sleeve="narrow", lower="armor_legs", armor="zha", outer="fur", boots=True,
      boot="ink", belt="leather", prop="dao", main="teal", sub="cinnabar", accent="gold", skin="ochre"),
    c("south_scholar", "南渡士人", "幅巾书笈·执卷", ["scholar", "clan"], "幅巾、交领大袖袍、书笈", "永嘉南渡／《晋书·王导传》",
      gender="m", build="normal", hair="topknot", headwear="jin", hatColor="ink", collar="cross",
      sleeve="huge", lower="robe", pattern="juancao", belt="silk", backItem="scroll", prop="juan",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("hermit", "隐士·陶潜", "竹冠鹤氅·拄杖", ["hermit", "elder"], "竹冠、交领大袖袍、鹤氅、长须", "陶渊明《归去来兮辞》／《归去来图》",
      gender="m", build="elder", hair="bun", headwear="zhu_hat", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", outer="hechang", outerColor="ochre", belt="silk",
      prop="zhang", main="ochre", sub="ink", accent="teal", skin="paper"),
    c("monk", "译经僧人", "剃度袈裟·锡杖经笈", ["faith", "scholar"], "剃度、交领袈裟、锡杖、经笈", "鸠摩罗什／敦煌壁画僧人像",
      gender="m", build="normal", hair="shaved", collar="straight", sleeve="wide", lower="robe",
      belt="none", backItem="scroll", prop="xi", main="cinnabar", sub="ochre", accent="gold",
      skin="ochre"),
    c("daoist", "道士·炼丹", "道冠鹤氅·执麈尾", ["faith", "elder"], "道冠、交领大袖袍、鹤氅、长须", "顾恺之《画云台山记》／北魏寇谦之",
      gender="m", build="elder", hair="bun", headwear="daoguan", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", outer="hechang", outerColor="ochre", belt="silk",
      prop="fuchen", main="ink", sub="ochre", accent="cinnabar", skin="paper"),
    c("lady_ruqun", "士族贵妇", "双环髻·间色裙·披帛", ["women", "clan"], "双环髻、交领大袖襦、间色裙、披帛", "顾恺之《女史箴图》《洛神赋图》",
      gender="f", build="slender", hair="double_ring", huadian=True, earrings=True, collar="cross",
      sleeve="huge", lower="jianse", skirtColor="cinnabar", stripeColor="teal", outer="pibo",
      drapeColor="ochre", belt="silk", prop="tuan", main="ochre", sub="ink", accent="gold", skin="paper"),
    c("village_woman", "采桑村妇", "头巾短襦·间色裙", ["women", "farmer"], "头巾、交领短襦、间色长裙", "嘉峪关魏晋墓壁画采桑图",
      gender="f", build="normal", hair="bun_side", headscarf="teal", collar="cross", sleeve="wide",
      lower="jianse", skirtColor="teal", stripeColor="ochre", belt="silk", prop="lan", main="ochre",
      sub="ink", accent="gold", skin="ochre"),
    c("young_noble", "士族少年", "小冠宽袍·执卷", ["scholar", "clan"], "小冠、交领宽袖袍、玉佩", "东晋墓志俑／《世说新语》",
      gender="m", build="slender", hair="topknot", headwear="guan", hatColor="ink", collar="cross",
      sleeve="huge", lower="robe", pattern="juancao", belt="jade", prop="juan", main="teal", sub="ink",
      accent="gold", skin="paper"),
    c("general_mingguang", "明光铠武将", "武冠·明光铠·持矛", ["martial", "official"], "武冠、明光铠、袴褶、皮靴", "南北朝明光铠陶俑／《周书》",
      gender="m", build="stocky", hair="topknot", headwear="wuguan", hatColor="ink", beard="full",
      collar="cross", sleeve="wide", lower="armor_legs", armor="mingguang", boots=True, boot="ink",
      belt="leather", prop="mao", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("river_merchant", "江船商旅", "幅巾负囊·持货袋", ["merchant", "common"], "幅巾、交领短袍、革带、行囊", "六朝建康／青瓷商旅俑",
      gender="m", build="stocky", hair="topknot", headwear="jin", hatColor="ink", beard="moustache",
      collar="cross", sleeve="narrow", lower="robe", belt="leather", backItem="bundle", prop="nang",
      main="teal", sub="ink", accent="gold", skin="ochre"),
    c("fisher_wei", "渔父", "斗笠蓑衣·撑篙", ["hermit", "elder"], "斗笠、蓑衣、交领短褐、长须", "《渔父图》／魏晋渔猎画像砖",
      gender="m", build="elder", hair="bun", headwear="douli", hatColor="ochre", beard="long",
      collar="cross_open", sleeve="narrow", lower="robe", outer="suoyi", shoes="bare", belt="cloth",
      prop="gao", main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("weaver_wei", "织女", "头巾长裙·理梭", ["craft", "women"], "头巾、交领短襦、百褶长裙", "嘉峪关魏晋墓壁画",
      gender="f", build="normal", hair="bun_side", headscarf="ochre", collar="cross", sleeve="wide",
      lower="pleat", skirtColor="teal", stripeColor="cinnabar", belt="silk", prop="suo",
      main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("physician_wei", "医者", "幅巾药葫芦·提药箱", ["medicine", "common"], "幅巾、交领宽袖袍、药葫芦", "皇甫谧《针灸甲乙经》／葛洪《肘后备急方》",
      gender="m", build="normal", hair="topknot", headwear="jin", hatColor="ochre", beard="three",
      collar="cross", sleeve="wide", lower="robe", belt="silk", backItem="gourd", prop="yuhan",
      main="ochre", sub="ink", accent="teal", skin="paper"),
    c("child_wei", "双髻女童", "双髻短襦·抱卷", ["child", "women"], "双髻、交领小襦、及膝裙", "南北朝童子俑",
      gender="f", build="child", hair="double_ring", collar="cross", sleeve="wide", length="knee",
      lower="pleat", skirtColor="cinnabar", belt="silk", prop="juan", main="teal", sub="ink",
      accent="gold", skin="paper"),
    c("old_woman_wei", "老妇", "头巾长袍·捧盘", ["women", "elder"], "头巾、交领宽袖袍、长裙", "北魏陶俑",
      gender="f", build="elder", hair="bun_side", headscarf="ink", collar="cross", sleeve="wide",
      lower="robe", belt="silk", prop="pan", main="ochre", sub="teal", accent="gold", skin="ochre"),
]

ROSTERS["suitang"] = [
    c("clan_elder", "乡望族长", "幞头圆领袍·拄杖", ["clan", "elder"], "软脚幞头、圆领宽袖袍、革带、长须", "唐墓壁画仪卫／《唐律疏议》乡里",
      gender="m", build="elder", hair="topknot", headwear="futou_soft", hatColor="ink", beard="long",
      collar="round", sleeve="wide", lower="robe", pattern="baoxiang", belt="leather", prop="zhang",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("official_fei", "绯袍文官", "幞头绯袍·执笏", ["official", "clan"], "展脚幞头、圆领绯袍、金带、笏板", "阎立本《步辇图》／《旧唐书·舆服志》",
      gender="m", build="normal", hair="topknot", headwear="futou_hard", hatColor="ink", beard="three",
      collar="round", sleeve="wide", lower="robe", pattern="baoxiang", bandh=12, belt="gold",
      beltBase="ink", prop="hu", main="cinnabar", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("official_qing", "青袍文官", "幞头青袍·执卷", ["official", "scholar"], "软脚幞头、圆领青袍、革带", "《旧唐书·舆服志》六品七品青绿",
      gender="m", build="slender", hair="topknot", headwear="futou_soft", hatColor="ink", beard="three",
      collar="round", sleeve="wide", lower="robe", pattern="baoxiang", belt="leather", prop="juan",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("general_mingguang", "明光铠武将", "武冠明光铠·持矛", ["martial", "official"], "武冠、明光铠、袴褶、皮靴", "敦煌壁画天王／唐代天王俑",
      gender="m", build="stocky", hair="topknot", headwear="wuguan", hatColor="ink", beard="full",
      collar="cross", sleeve="wide", lower="armor_legs", armor="mingguang", boots=True, boot="ink",
      belt="leather", prop="mao", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("fubing", "府兵", "头巾圆领·张弓负矢", ["martial", "common"], "头巾、圆领窄袖、札甲、绑腿皮靴", "吐鲁番阿斯塔那俑／敦煌壁画",
      gender="m", build="normal", hair="topknot", headscarf="cinnabar", collar="round", sleeve="narrow",
      lower="armor_legs", armor="zha", boots=True, boot="ink", binded=True, belt="leather",
      backItem="quiver", prop="gong", main="ink", sub="ochre", accent="gold", skin="ochre"),
    c("scholar_jinshi", "白袍举子", "幞头圆领·负笈执卷", ["scholar", "clan"], "软脚幞头、圆领白袍、革带、书笈", "唐代进士「白衣公卿」／雁塔题名",
      gender="m", build="slender", hair="topknot", headwear="futou_soft", hatColor="ink", collar="round",
      sleeve="wide", lower="robe", pattern="baoxiang", belt="leather", backItem="scroll", prop="juan",
      main="paper", sub="teal", accent="gold", trim="teal", skin="paper"),
    c("poet_libai", "诗人·李白", "幞头圆领·携酒葫芦", ["scholar", "entertain"], "软脚幞头、圆领宽袖袍、革带、酒葫芦", "杜甫《饮中八仙歌》／范传正《李公新墓碑》",
      gender="m", build="normal", hair="topknot", headwear="futou_soft", hatColor="ink", beard="three",
      collar="round", sleeve="wide", lower="robe", pattern="baoxiang", belt="silk", prop="jiu",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("noblewoman_tang", "贵妇·齐胸襦裙", "高髻花钿·齐胸裙披帛", ["women", "clan"], "高髻、花钿面靥、齐胸襦裙、披帛", "周昉《簪花仕女图》／张萱《捣练图》",
      gender="f", build="slender", hair="high", huadian=True, mianye=True, earrings=True, collar="cross",
      sleeve="huge", waist="high", lower="jianse", skirtColor="cinnabar", stripeColor="gold",
      outer="pibo", drapeColor="ochre", belt="none", prop="tuan", main="ochre", sub="ink",
      accent="gold", trim="gold", skin="paper"),
    c("maid_tang", "仕女·捧盘", "高髻齐胸裙·捧茶盘", ["women", "common"], "高髻、花钿、齐胸襦裙、披帛", "张萱《虢国夫人游春图》／唐墓壁画",
      gender="f", build="normal", hair="high", huadian=True, earrings=True, collar="cross", sleeve="wide",
      waist="high", lower="pleat", skirtColor="teal", stripeColor="ochre", outer="pibo",
      drapeColor="paper", belt="none", prop="pan", main="ochre", sub="ink", accent="gold", skin="paper"),
    c("hu_hostess", "胡姬·当垆", "胡帽翻领·间色裙披帛", ["women", "minority"], "胡帽、翻领窄袖、间色裙、披帛、酒葫芦", "白居易《胡旋女》／唐 胡人俑",
      gender="f", build="slender", hair="bun_side", headwear="hufu", hatColor="cinnabar", earrings=True,
      collar="lapel", sleeve="narrow", waist="high", lower="jianse", skirtColor="cinnabar",
      stripeColor="gold", outer="pibo", drapeColor="teal", belt="leather", prop="jiu",
      main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("sogdian_merchant", "粟特胡商", "胡帽翻领袍·负囊持袋", ["merchant", "minority"], "胡帽、翻领窄袖袍、蹀躞带、行囊", "粟特胡商俑／敦煌《胡商遇盗图》",
      gender="m", build="stocky", hair="topknot", headwear="hufu", hatColor="teal", beard="full",
      collar="lapel", sleeve="narrow", lower="robe", pattern="baoxiang", belt="leather", diexie=True,
      backItem="bundle", prop="nang", main="cinnabar", sub="ink", accent="gold", skin="ochre"),
    c("monk_xuanzang", "玄奘·行脚僧", "剃度袈裟·负笈锡杖", ["faith", "scholar"], "剃度、交领袈裟、经笈、锡杖", "《大唐西域记》／《大慈恩寺三藏法师传》",
      gender="m", build="normal", hair="shaved", collar="straight", sleeve="wide", lower="robe",
      belt="none", backItem="scroll", prop="xi", main="cinnabar", sub="ochre", accent="gold",
      skin="paper"),
    c("daoist_tang", "道士·司马承祯", "道冠鹤氅·执麈尾", ["faith", "elder"], "道冠、交领大袖袍、鹤氅、长须", "《旧唐书·隐逸传》司马承祯",
      gender="m", build="elder", hair="bun", headwear="daoguan", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", outer="hechang", outerColor="ochre", belt="silk",
      prop="fuchen", main="ink", sub="ochre", accent="cinnabar", skin="paper"),
    c("woman_manswear", "男装仕女", "幞头圆领袍·执马鞭", ["women", "minority"], "幞头、圆领窄袖袍、革带、皮靴、马鞭", "张萱《虢国夫人游春图》／唐女骑马俑",
      gender="f", build="slender", hair="bun_side", headwear="futou_hard", hatColor="ink",
      collar="round", sleeve="narrow", lower="robe", pattern="baoxiang", belt="leather",
      boots=True, boot="ink", prop="bianzi", main="cinnabar", sub="ink", accent="gold", skin="paper"),
    c("farmer_tang", "曲辕犁农夫", "斗笠短褐·扶犁", ["farmer", "common"], "斗笠、交领短褐、麻裤绑腿、跣足", "陆龟蒙《耒耜经》／敦煌农耕图",
      gender="m", build="normal", hair="topknot", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", length="knee", lower="pants", binded=True, shoes="bare", belt="cloth",
      prop="lei", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("boatman_tang", "漕船船夫", "斗笠蓑衣·撑篙", ["common", "merchant"], "斗笠、蓑衣、交领短褐、麻裤", "唐 漕运文献／洛阳含嘉仓",
      gender="m", build="stocky", hair="topknot", headwear="douli", hatColor="ochre", beard="full",
      collar="cross_open", sleeve="narrow", lower="robe", outer="suoyi", shoes="bare", belt="cloth",
      prop="gao", main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("weaver_tang", "织锦女", "头巾窄袖·理梭织锦", ["craft", "women"], "头巾、交领窄袖襦、长裙、丝带", "吐鲁番阿斯塔那唐俑／联珠纹锦",
      gender="f", build="normal", hair="bun_side", headscarf="teal", collar="cross", sleeve="narrow",
      lower="pleat", skirtColor="ochre", stripeColor="cinnabar", belt="silk", prop="suo",
      main="teal", sub="ink", accent="gold", skin="ochre"),
    c("musician_tang", "教坊乐伎", "高髻齐胸裙·抱琵琶", ["entertain", "women"], "高髻、花钿、齐胸襦裙、披帛、琵琶", "唐三彩乐俑／敦煌壁画伎乐",
      gender="f", build="slender", hair="high", huadian=True, earrings=True, collar="cross", sleeve="wide",
      waist="high", lower="jianse", skirtColor="teal", stripeColor="gold", outer="pibo",
      drapeColor="cinnabar", belt="none", prop="pipa", main="ochre", sub="ink", accent="gold",
      skin="paper"),
    c("child_tang", "蒙童", "总角圆领袍·抱卷", ["child", "scholar"], "总角、圆领小袍、革带", "唐代童子俑／《蒙求》",
      gender="m", build="child", hair="child", collar="round", sleeve="wide", length="knee",
      lower="robe", prop="juan", main="teal", sub="ink", accent="gold", skin="paper"),
    c("physician_tang", "村医·药王", "幞头长须·负药葫芦", ["medicine", "elder"], "软脚幞头、交领宽袖袍、药葫芦", "孙思邈《千金方》／敦煌医药卷子",
      gender="m", build="elder", hair="topknot", headwear="futou_soft", hatColor="ink", beard="long",
      collar="cross", sleeve="wide", lower="robe", belt="silk", backItem="gourd", prop="yuhan",
      main="ochre", sub="ink", accent="teal", skin="paper"),
]

ROSTERS["songyuan"] = [
    c("clan_head_song", "义门家长", "幅巾长袍·拄杖主家", ["clan", "elder"], "幅巾、交领宽袖袍、丝带、长须、竹杖", "宋 义门家法／《吕氏乡约》",
      gender="m", build="elder", hair="topknot", headwear="jin", hatColor="ink", beard="long", collar="cross",
      sleeve="wide", lower="robe", pattern="binglie", belt="silk", prop="zhang", main="teal", sub="ink",
      accent="gold", skin="paper"),
    c("official_song", "绯袍文官", "展脚幞头·圆领公服", ["official", "clan"], "展脚幞头、圆领宽袖公服、革带、笏板", "《宋史·舆服志》／宋陵石翁仲",
      gender="m", build="normal", hair="topknot", headwear="futou_hard", hatColor="ink", beard="three",
      collar="round", sleeve="huge", lower="robe", pattern="binglie", bandh=12, belt="gold",
      beltBase="ink", prop="hu", main="cinnabar", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("scholar_song", "东坡巾士人", "方巾宽袍·负笈执卷", ["scholar", "clan"], "方巾（东坡巾）、交领宽袖袍、书笈", "宋 苏轼画像／李公麟《西园雅集图》",
      gender="m", build="slender", hair="topknot", headwear="fangjin", hatColor="ink", beard="three",
      collar="cross", sleeve="wide", lower="robe", pattern="binglie", belt="silk", backItem="scroll",
      prop="juan", main="teal", sub="ink", accent="gold", skin="paper"),
    c("neo_confucian", "理学先生", "儒巾鹤氅·抱经卷", ["scholar", "elder"], "儒巾、交领宽袖袍、鹤氅、长须", "朱熹《家礼》／《晦庵先生朱文公像》",
      gender="m", build="elder", hair="topknot", headwear="rujin", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", outer="hechang", outerColor="ochre", belt="silk",
      prop="juan", main="ochre", sub="ink", accent="teal", skin="paper"),
    c("general_song", "宋将·山文甲", "武冠山文甲·持矛", ["martial", "official"], "武冠、山文甲、袴褶、皮靴", "刘松年《中兴四将图》／宋 山文甲俑",
      gender="m", build="stocky", hair="topknot", headwear="wuguan", hatColor="ink", beard="full",
      collar="cross", sleeve="wide", lower="armor_legs", armor="shanwen", boots=True, boot="ink",
      belt="leather", prop="mao", main="ink", sub="cinnabar", accent="gold", skin="ochre"),
    c("archer_song", "厢军弓手", "头巾短甲·张弓负矢", ["martial", "common"], "头巾、交领短袍、札甲、绑腿皮靴", "《宋史·兵志》／《清明上河图》弓手",
      gender="m", build="normal", hair="topknot", headscarf="cinnabar", collar="cross_open", sleeve="narrow",
      lower="armor_legs", armor="zha", boots=True, boot="ink", binded=True, belt="leather",
      backItem="quiver", prop="gong", main="ink", sub="ochre", accent="gold", skin="ochre"),
    c("farmer_song", "圩田农夫", "斗笠短褐·执耒", ["farmer", "common"], "斗笠、交领短褐、麻裤绑腿、跣足", "陈旉《农书》／楼璹《耕织图》",
      gender="m", build="normal", hair="topknot", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", length="knee", lower="pants", binded=True, shoes="bare", belt="cloth",
      prop="lei", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("child_song", "村塾蒙童", "总角短袍·抱书卷", ["child", "scholar"], "总角、交领小袍、布带", "宋代村塾／《三字经》成书前蒙书",
      gender="m", build="child", hair="child", collar="cross", sleeve="wide", length="knee",
      lower="robe", belt="cloth", prop="juan", main="teal", sub="ink", accent="ochre", skin="paper"),
    c("merchant_song", "交子铺商贾", "小帽长袍·持算盘", ["merchant", "clan"], "小帽、交领宽袖袍、革带、算盘", "北宋交子／《清明上河图》商铺",
      gender="m", build="stocky", hair="topknot", headwear="xiaomao", hatColor="ink", beard="three",
      collar="cross", sleeve="wide", lower="robe", pattern="binglie", belt="leather", prop="suanpan",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("peddler_song", "货郎", "小帽负篓·摇拨浪鼓", ["merchant", "common"], "小帽、交领短袍、背篓、拨浪鼓", "李嵩《货郎图》",
      gender="m", build="normal", hair="topknot", headwear="xiaomao", hatColor="ink", beard="three",
      collar="cross", sleeve="narrow", lower="robe", belt="cloth", backItem="basket", prop="xiaogu",
      main="ochre", sub="ink", accent="cinnabar", skin="ochre"),
    c("boatman_song", "汴河船夫", "毡笠短褐·撑篙", ["common", "merchant"], "毡笠、交领短褐、麻裤、跣足", "张择端《清明上河图》",
      gender="m", build="stocky", hair="topknot", headwear="zhanli", hatColor="ink", beard="full",
      collar="cross_open", sleeve="narrow", lower="robe", shoes="bare", belt="cloth", prop="gao",
      main="teal", sub="ink", accent="ochre", skin="ochre"),
    c("lady_song", "仕女·褙子", "高髻褙子·执团扇", ["women", "clan"], "高髻、直领褙子、抹胸长裙、团扇", "《听琴图》／南宋黄升墓服饰",
      gender="f", build="slender", hair="high", earrings=True, collar="straight", sleeve="wide",
      lower="pleat", skirtColor="ochre", stripeColor="teal", outer="beizi", outerColor="teal",
      belt="silk", prop="tuan", main="paper", sub="ink", accent="gold", skin="paper"),
    c("village_woman_song", "村妇·百迭裙", "头巾短襦·百迭裙", ["women", "farmer"], "头巾、交领短襦、百迭裙", "南宋黄升墓服饰／《耕织图》",
      gender="f", build="normal", hair="bun_side", headscarf="ochre", collar="cross", sleeve="wide",
      lower="baidie", skirtColor="teal", stripeColor="ochre", belt="silk", prop="lan", main="ochre",
      sub="ink", accent="gold", skin="ochre"),
    c("weaver_song", "织女", "头巾窄袖·理梭织罗", ["craft", "women"], "头巾、交领窄袖襦、长裙", "《耕织图》／宋代罗织物",
      gender="f", build="normal", hair="bun_side", headscarf="teal", collar="cross", sleeve="narrow",
      lower="pleat", skirtColor="ochre", stripeColor="teal", belt="silk", prop="suo", main="teal",
      sub="ink", accent="gold", skin="ochre"),
    c("monk_song", "禅僧", "剃度直裰·捧钵", ["faith", "elder"], "剃度、交领直裰、长须、钵盂", "宋《禅苑清规》／大足石刻僧像",
      gender="m", build="elder", hair="shaved", collar="straight", sleeve="wide", lower="robe",
      belt="none", prop="bo", main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("daoist_song", "道士", "道冠鹤氅·执麈尾", ["faith", "elder"], "道冠、交领大袖袍、鹤氅、长须", "武宗元《朝元仙仗图》",
      gender="m", build="elder", hair="bun", headwear="daoguan", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", outer="hechang", outerColor="ochre", belt="silk",
      prop="fuchen", main="ink", sub="ochre", accent="cinnabar", skin="paper"),
    c("mongol_warrior", "蒙古武士", "毡帽皮裘·张弓负矢", ["martial", "minority"], "毡帽、交领窄袖袍、皮裘、革带、皮靴", "刘贯道《元世祖出猎图》／元 陶俑",
      gender="m", build="stocky", hair="topknot", headwear="zhanmao", hatColor="ink", beard="full",
      collar="round", sleeve="narrow", lower="robe", outer="fur", belt="leather", diexie=True,
      boots=True, boot="ink", backItem="quiver", prop="gong", main="cinnabar", sub="ink",
      accent="gold", skin="ochre"),
    c("yuan_official", "元代官员·辫线袄", "毡帽圆领·辫线袄执笏", ["official", "minority"], "毡帽、圆领窄袖辫线袄、革带、笏板", "赵孟頫《浴马图》／元 辫线袄陶俑",
      gender="m", build="normal", hair="topknot", headwear="zhanmao", hatColor="ink", beard="three",
      collar="round", sleeve="narrow", lower="robe", pattern="binglie", belt="leather", prop="hu",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("lady_yuan", "元代贵妇·罟罟冠", "罟罟冠·交领长袍", ["women", "minority"], "罟罟冠、交领宽袖长袍、革带", "元 皇后像／《元史·舆服志》罟罟冠",
      gender="f", build="slender", hair="high", headwear="gugu", hatColor="cinnabar", earrings=True,
      collar="cross", sleeve="wide", lower="robe", pattern="binglie", belt="leather", prop="tuan",
      main="cinnabar", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("storyteller_song", "女先生·说书", "头巾长袍·击小鼓", ["entertain", "women"], "头巾、交领宽袖袍、说书小鼓", "宋元话本／《清明上河图》说书场景",
      gender="f", build="normal", hair="bun_side", headscarf="cinnabar", collar="cross", sleeve="wide",
      lower="robe", belt="silk", prop="xiaogu", main="teal", sub="ink", accent="gold", skin="ochre"),
]

ROSTERS["ming"] = [
    c("clan_head", "乡绅族长", "方巾道袍·拄杖主祠", ["clan", "elder"], "方巾、交领宽袖道袍、丝带、长须、竹杖", "明 乡绅画像／《明会典》乡饮酒礼",
      gender="m", build="elder", hair="topknot", headwear="fangjin", hatColor="ink", beard="long",
      collar="cross", sleeve="wide", lower="robe", pattern="fangsheng", belt="silk", prop="zhang",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("official_ming", "绯袍文官·补服", "乌纱帽·圆领补服执笏", ["official", "clan"], "乌纱帽、圆领宽袖补服、禽补、角带、笏板", "《明史·舆服志》／孔府旧藏明代官服",
      gender="m", build="normal", hair="topknot", headwear="wushamao", hatColor="ink", beard="three",
      collar="round", sleeve="huge", lower="robe", pattern="fangsheng", bandh=12, badge="buzi_wen",
      belt="jade", beltBase="ink", prop="hu", main="cinnabar", sub="ink", accent="gold", trim="gold",
      skin="paper"),
    c("general_ming", "武官·补服", "乌纱帽·圆领兽补佩剑", ["martial", "official"], "乌纱帽、圆领宽袖补服、兽补、革带、佩剑", "《明会典》武官补子／明人画像",
      gender="m", build="stocky", hair="topknot", headwear="wushamao", hatColor="ink", beard="full",
      collar="round", sleeve="wide", lower="robe", pattern="fangsheng", badge="buzi_wu",
      belt="leather", prop="jian", main="cinnabar", sub="ink", accent="gold", trim="gold", skin="ochre"),
    c("jinyiwei", "锦衣卫·飞鱼服", "乌纱帽·飞鱼服佩刀", ["martial", "official"], "乌纱帽、圆领宽袖飞鱼服、蹀躞带、绣春刀", "《明史·职官志》／明 飞鱼服画像",
      gender="m", build="normal", hair="topknot", headwear="wushamao", hatColor="ink", beard="three",
      collar="round", sleeve="wide", lower="robe", pattern="fangsheng", badge="feiyu", belt="leather",
      diexie=True, boots=True, boot="ink", prop="dao", main="teal", sub="ink", accent="gold",
      trim="gold", skin="paper"),
    c("scholar_ming", "儒生", "儒巾襕衫·负笈执卷", ["scholar", "clan"], "儒巾、交领宽袖襕衫、丝带、书笈", "《明会典》儒巾／明 儒士画像",
      gender="m", build="slender", hair="topknot", headwear="rujin", hatColor="ink", collar="cross",
      sleeve="wide", lower="robe", pattern="fangsheng", belt="silk", backItem="scroll", prop="juan",
      main="ochre", sub="ink", accent="teal", skin="paper"),
    c("daopao_scholar", "道袍士人", "方巾道袍·执麈尾", ["scholar", "clan"], "方巾、交领大袖道袍、丝带、麈尾", "唐寅《事茗图》／文徵明画像",
      gender="m", build="normal", hair="topknot", headwear="fangjin", hatColor="ink", beard="three",
      collar="cross", sleeve="huge", lower="robe", pattern="fangsheng", belt="silk", prop="fuchen",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("farmer_ming", "农夫", "斗笠短褐·执锄", ["farmer", "common"], "斗笠、交领短褐、麻裤绑腿、跣足", "宋应星《天工开物》／《耕织图》",
      gender="m", build="normal", hair="topknot", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", length="knee", lower="pants", binded=True, shoes="bare", belt="cloth",
      prop="chu", main="ochre", sub="ink", accent="teal", skin="ochre"),
    c("merchant_ming", "商贾", "小帽长袍·持算盘", ["merchant", "clan"], "小帽、交领宽袖袍、革带、算盘", "明《士商类要》／仇英《清明上河图》",
      gender="m", build="stocky", hair="topknot", headwear="xiaomao", hatColor="ink", beard="three",
      collar="cross", sleeve="wide", lower="robe", pattern="fangsheng", belt="leather", prop="suanpan",
      main="teal", sub="ink", accent="gold", skin="paper"),
    c("peddler_ming", "货郎", "小帽负篓·摇拨浪鼓", ["merchant", "common"], "小帽、交领短袍、背篓、拨浪鼓", "仇英《清明上河图》／明 货郎图",
      gender="m", build="normal", hair="topknot", headwear="xiaomao", hatColor="ink", collar="cross_open",
      sleeve="narrow", lower="robe", belt="cloth", backItem="basket", prop="xiaogu", main="ochre",
      sub="ink", accent="cinnabar", skin="ochre"),
    c("weaver_ming", "织工", "头巾短襦·马面裙理梭", ["craft", "women"], "头巾、交领短襦、马面裙、织梭", "《天工开物·乃服》／江宁织造",
      gender="f", build="normal", hair="bun_side", headscarf="teal", collar="cross", sleeve="narrow",
      lower="mamian", skirtColor="teal", panelColor="ochre", panelMotif="cloud", belt="silk",
      prop="suo", main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("lady_ming", "仕女·袄裙", "狄髻头面·袄裙马面", ["women", "clan"], "狄髻头面、交领宽袖袄、马面裙、云肩", "定陵出土服饰／孔府旧藏／唐寅《王蜀宫妓图》",
      gender="f", build="slender", hair="high", headwear="diji", hatColor="ink", earrings=True,
      collar="cross", sleeve="wide", lower="mamian", skirtColor="cinnabar", panelColor="gold",
      panelMotif="baoxiang", outer="yunjian", drapeColor="gold", belt="silk", prop="tuan",
      main="teal", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("lady_beijia", "仕女·比甲", "高髻·比甲长裙执扇", ["women", "clan"], "高髻、交领宽袖襦、比甲、马面裙、折扇", "明 比甲俑／《金瓶梅》插图",
      gender="f", build="slender", hair="high", earrings=True, collar="cross", sleeve="wide",
      lower="mamian", skirtColor="ochre", panelColor="teal", panelMotif="cloud", outer="beijia",
      outerColor="teal", belt="silk", prop="zhe", main="paper", sub="ink", accent="gold", skin="paper"),
    c("matron_ming", "主母·披风", "狄髻披风·执折扇", ["women", "elder"], "狄髻、交领宽袖袍、披风、马面裙、折扇", "定陵出土服饰／孔府旧藏",
      gender="f", build="elder", hair="high", headwear="diji", hatColor="ink", earrings=True,
      collar="straight", sleeve="wide", lower="mamian", skirtColor="teal", panelColor="gold",
      panelMotif="baoxiang", outer="pifeng", outerColor="cinnabar", belt="silk", prop="zhe",
      main="ochre", sub="ink", accent="gold", trim="gold", skin="paper"),
    c("village_woman_ming", "农家妇", "头巾短襦·马面裙", ["women", "farmer"], "头巾、交领短襦、马面裙、提篮", "明 《耕织图》／仇英《清明上河图》",
      gender="f", build="normal", hair="bun_side", headscarf="ochre", collar="cross", sleeve="wide",
      lower="mamian", skirtColor="teal", panelColor="ochre", panelMotif="cloud", belt="silk",
      prop="lan", main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("soldier_ming", "红胖袄兵士", "毡帽胖袄·持矛负矢", ["martial", "common"], "毡帽、红胖袄、绑腿、皮靴、箭囊", "《明史·兵志》／戚继光《纪效新书》",
      gender="m", build="normal", hair="topknot", headwear="zhanmao", hatColor="ink", collar="round",
      sleeve="narrow", lower="armor_legs", armor="panger", pangerColor="cinnabar", boots=True,
      boot="ink", binded=True, belt="leather", backItem="quiver", prop="mao", main="cinnabar",
      sub="ink", accent="gold", skin="ochre"),
    c("navy_ming", "水军·福船兵", "毡笠短褐·执刀", ["martial", "common"], "毡笠、交领短褐、麻裤、皮靴、腰刀", "戚继光《纪效新书》／明代水军",
      gender="m", build="stocky", hair="topknot", headwear="zhanli", hatColor="ink", beard="full",
      collar="cross_open", sleeve="narrow", lower="robe", belt="leather", boots=True, boot="ink",
      prop="dao", main="teal", sub="ink", accent="gold", skin="ochre"),
    c("physician_ming", "医者·李时珍", "方巾长须·负药葫芦", ["medicine", "elder"], "方巾、交领宽袖袍、药葫芦、药箱", "李时珍《本草纲目》金陵本／明 医者画像",
      gender="m", build="elder", hair="topknot", headwear="fangjin", hatColor="ink", beard="long",
      collar="cross", sleeve="wide", lower="robe", belt="silk", backItem="gourd", prop="yuhan",
      main="ochre", sub="ink", accent="teal", skin="paper"),
    c("monk_ming", "云游僧", "剃度直裰·持锡杖", ["faith", "common"], "剃度、交领直裰、锡杖", "《金陵梵刹志》／明 僧像",
      gender="m", build="normal", hair="shaved", collar="straight", sleeve="wide", lower="robe",
      belt="none", prop="xi", main="ochre", sub="ink", accent="gold", skin="ochre"),
    c("daoist_ming", "道士", "道冠鹤氅·执麈尾", ["faith", "elder"], "道冠、交领大袖袍、鹤氅、长须", "《道藏》／明 道士画像",
      gender="m", build="elder", hair="bun", headwear="daoguan", hatColor="ink", beard="long",
      collar="cross", sleeve="huge", lower="robe", outer="hechang", outerColor="teal", belt="silk",
      prop="fuchen", main="ink", sub="ochre", accent="cinnabar", skin="paper"),
    c("child_ming", "蒙童", "总角短袍·执毛笔", ["child", "scholar"], "总角、交领小袍、布带", "明 《三字经》／村塾图",
      gender="m", build="child", hair="child", collar="cross", sleeve="wide", length="knee",
      lower="robe", belt="cloth", prop="bi", main="teal", sub="ink", accent="gold", skin="paper"),
    c("courier_ming", "急递铺驿使", "小帽短袍·负文书", ["common", "official"], "小帽、交领短袍、革带、行囊、文书", "《明会典》急递铺／明代驿使",
      gender="m", build="normal", hair="topknot", headwear="xiaomao", hatColor="ink", collar="cross",
      sleeve="narrow", lower="robe", belt="leather", backItem="bundle", prop="juan", main="ochre",
      sub="ink", accent="teal", skin="ochre"),
    c("salt_worker_ming", "盐工", "斗笠短褐·持盐耙", ["farmer", "common"], "斗笠、交领短褐、麻裤、跣足、盐耙", "《天工开物·作咸》",
      gender="m", build="stocky", hair="topknot", headwear="douli", hatColor="ochre", collar="cross_open",
      sleeve="narrow", length="knee", lower="pants", shoes="bare", belt="cloth", backItem="basket",
      prop="pa", main="paper", sub="ink", accent="ochre", trim="ink", skin="ochre"),
]

# @@ROSTERS@@


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;"))


def text_w(s, size):
    w = 0.0
    for ch in s:
        w += size if unicodedata.east_asian_width(ch) in ("W", "F") else size * 0.56
    return w


def fit(s, size, maxw):
    if text_w(s, size) <= maxw:
        return s
    out = ""
    for ch in s:
        if text_w(out + ch + "…", size) > maxw:
            break
        out += ch
    return out + "…"


def header(period, count, female, sprites, H=CANVAS_H):
    H = H
    pid = period["id"]
    name = period["name"]
    p = []
    p.append(f'<rect x="0" y="0" width="{CANVAS_W}" height="{H}" fill="{PAL["paper"]}"/>')
    # soft paper wash blocks
    p.append(f'<rect x="0" y="0" width="{CANVAS_W}" height="190" fill="{PAL["ochre"]}" fill-opacity="0.30"/>')
    p.append(f'<rect x="0" y="183" width="{CANVAS_W}" height="3" fill="{PAL["gold"]}" fill-opacity="0.85"/>')
    p.append(f'<rect x="0" y="186" width="{CANVAS_W}" height="1.2" fill="{PAL["ink"]}" fill-opacity="0.55"/>')
    # frame
    p.append(f'<rect x="26" y="26" width="{CANVAS_W - 52}" height="{H - 52}" fill="none" stroke="{PAL["gold"]}" stroke-width="2.4"/>')
    p.append(f'<rect x="34" y="34" width="{CANVAS_W - 68}" height="{H - 68}" fill="none" stroke="{PAL["ink"]}" stroke-width="0.9" stroke-opacity="0.65"/>')
    # corner motif
    for (mx, my) in ((46, 46), (CANVAS_W - 46, 46), (46, H - 46), (CANVAS_W - 46, H - 46)):
        p.append(f'<g opacity="0.55">{motif(period["motifId"], mx, my, 7, "gold", 0.95, 1.4)}</g>')
    # title block
    p.append(f'<text x="{MARGIN}" y="92" font-family="{FONT_T}" font-size="42" font-weight="700" fill="{PAL["ink"]}" letter-spacing="4">{esc(name)} · 人物图鉴</text>')
    p.append(f'<text x="{MARGIN}" y="126" font-family="{FONT_B}" font-size="16" fill="{PAL["ink"]}" fill-opacity="0.82">{esc(period["tagline"])}　｜　衣冠形制据出土文物与传世文献　｜　2.5D 立绘 · 前／背双视图</text>')
    p.append(f'<text x="{MARGIN}" y="152" font-family="{FONT_B}" font-size="13" fill="{PAL["ink"]}" fill-opacity="0.66">参考依据：{esc(period["basis"])}</text>')
    # right stats block
    rx = CANVAS_W - MARGIN - 300
    p.append(f'<rect x="{rx}" y="60" width="300" height="88" fill="{PAL["cinnabar"]}" fill-opacity="0.10" stroke="{PAL["cinnabar"]}" stroke-width="1.4"/>')
    p.append(f'<text x="{rx + 16}" y="88" font-family="{FONT_T}" font-size="20" fill="{PAL["cinnabar"]}">{esc(period["motif"])}　·　{pid}</text>')
    p.append(f'<text x="{rx + 16}" y="114" font-family="{FONT_B}" font-size="13" fill="{PAL["ink"]}">角色 {count} 位　女眷 {female} 位　立绘 {sprites} 帧</text>')
    yr = period["yearRange"]
    ys = ("上古—前2070" if yr[0] is None else f"前{-yr[0]}—前{-yr[1]}" if yr[1] < 0 else
          f"前{-yr[0]}—{yr[1]}" if yr[0] < 0 else f"{yr[0]}—{yr[1]}")
    p.append(f'<text x="{rx + 16}" y="136" font-family="{FONT_B}" font-size="12" fill="{PAL["ink"]}" fill-opacity="0.7">纪年：{esc(ys)}　｜　纹样：{esc(period["motif"])}</text>')
    # seal
    sx, sy = CANVAS_W - MARGIN - 58, 168
    p.append(f'<rect x="{sx}" y="{sy}" width="52" height="52" rx="4" fill="{PAL["cinnabar"]}"/>')
    p.append(f'<text x="{sx + 26}" y="{sy + 24}" text-anchor="middle" font-family="{FONT_T}" font-size="19" fill="{PAL["paper"]}">寻</text>')
    p.append(f'<text x="{sx + 26}" y="{sy + 45}" text-anchor="middle" font-family="{FONT_T}" font-size="19" fill="{PAL["paper"]}">姓</text>')
    # motif strip
    for i in range(23):
        p.append(motif(period["motifId"], 96 + i * 80, 178, 4.2, "cinnabar" if i % 2 else "gold", 0.5, 1.0))
    return "".join(p)


def cell_svg(period, ch, col, row):
    pid = period["id"]
    x0 = MARGIN + col * CELL_W
    y0 = GRID_TOP + row * CELL_H
    f = Fig(ch, "front", f"{pid}_{ch['slug']}_f")
    b = Fig(ch, "back", f"{pid}_{ch['slug']}_b")
    ffrag = f.render()
    bfrag = b.render()
    base_y = y0 + 316
    fscale = SCALE
    bscale = SCALE * 0.94
    fx = x0 + ANCHOR_FRONT
    bx = x0 + ANCHOR_BACK
    out = []
    out.append(f'<g data-char-id="{esc(ch["id"])}" data-name="{esc(ch["name"])}" data-gender="{ch.get("gender", "m")}" '
               f'data-build="{ch.get("build", "normal")}" data-tags="{esc(",".join(ch.get("tags", [])))}" '
               f'data-cell="{col},{row}">')
    out.append(f'<rect x="{x0 + 8}" y="{y0 + 4}" width="{CELL_W - 16}" height="{CELL_H - 12}" fill="{PAL["paper"]}" fill-opacity="0.55"/>')
    out.append(f'<rect x="{x0 + 8}" y="{y0 + 4}" width="{CELL_W - 16}" height="{CELL_H - 12}" fill="none" stroke="{PAL["gold"]}" stroke-width="0.8" stroke-opacity="0.55"/>')
    out.append(f'<g opacity="0.35">{motif(period["motifId"], x0 + 22, y0 + 22, 3.2, "gold", 0.9, 1.0)}</g>')
    out.append(f'<text x="{x0 + CELL_W / 2:.0f}" y="{y0 + 36}" text-anchor="middle" font-family="{FONT_T}" font-size="22" font-weight="700" fill="{PAL["ink"]}">{esc(ch["name"])}</text>')
    out.append(f'<text x="{x0 + CELL_W / 2:.0f}" y="{y0 + 56}" text-anchor="middle" font-family="{FONT_B}" font-size="12.5" fill="{PAL["ink"]}" fill-opacity="0.66">{esc(fit(ch["caption"], 12.5, CELL_W - 40))}</text>')
    out.append(f'<g transform="translate({fx},{base_y}) scale({fscale})">{ffrag}</g>')
    out.append(f'<g transform="translate({bx},{base_y}) scale({bscale})">{bfrag}</g>')
    # view labels
    for (lx, lab) in ((fx, "前"), (bx, "背")):
        out.append(f'<circle cx="{lx}" cy="{base_y + 26}" r="9.5" fill="{PAL["paper"]}" stroke="{PAL["gold"]}" stroke-width="1.0"/>')
        out.append(f'<text x="{lx}" y="{base_y + 30}" text-anchor="middle" font-family="{FONT_B}" font-size="11" fill="{PAL["ink"]}" fill-opacity="0.8">{lab}</text>')
    out.append(f'<line x1="{x0 + 26}" y1="{y0 + CELL_H - 22}" x2="{x0 + CELL_W - 26}" y2="{y0 + CELL_H - 22}" stroke="{PAL["ink"]}" stroke-width="0.7" stroke-opacity="0.22"/>')
    out.append(f'<g transform="translate({x0 + CELL_W / 2:.0f},{y0 + CELL_H - 22}) rotate(45)" opacity="0.7"><rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="{PAL["gold"]}"/></g>')
    out.append('</g>')
    # atlas boxes (local sheet coordinates)
    fw, fh = int(f.hw + 54), int(f.H + 46)
    bw, bh = int(b.hw + 54), int(b.H + 46)
    atlas = {
        "front": [round(fx - fw * fscale, 1), round(base_y - fh * fscale, 1), round(2 * fw * fscale, 1), round(fh * fscale + 8, 1)],
        "back": [round(bx - bw * bscale, 1), round(base_y - bh * bscale, 1), round(2 * bw * bscale, 1), round(bh * bscale + 8, 1)],
    }
    return "".join(out), atlas


def sheet_footer(period, count, H=CANVAS_H):
    y = H - 52
    return (f'<g data-layer="footer"><line x1="{MARGIN}" y1="{y - 22}" x2="{CANVAS_W - MARGIN}" y2="{y - 22}" stroke="{PAL["gold"]}" stroke-width="1.2" stroke-opacity="0.8"/>'
            f'<text x="{MARGIN}" y="{y + 2}" font-family="{FONT_B}" font-size="12.5" fill="{PAL["ink"]}" fill-opacity="0.72">'
            f'《寻姓：九州迁徙录》分时期人物资产 · {esc(period["name"])} · {count} 位角色 × 前／背双视图 · 资产复用：姓氏参数包仅引用 period 与角色 id／标签，不复制本图</text>'
            f'<text x="{CANVAS_W - MARGIN}" y="{y + 2}" text-anchor="end" font-family="{FONT_B}" font-size="12" fill="{PAL["cinnabar"]}" fill-opacity="0.85">' + STANDARD + '</text></g>')


def gen_period(period):
    pid = period["id"]
    raw = ROSTERS[pid]
    chars = [build_char(pid, e) for e in raw]
    n = len(chars)
    rows = (n + COLS - 1) // COLS
    height = GRID_TOP + rows * CELL_H + 62
    sheet = []
    sheet.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {CANVAS_W} {height}" width="{CANVAS_W}" height="{height}" '
                 f'data-period="{pid}" data-standard="{STANDARD}" data-projection="2.5d-billboard" role="img" aria-label="{esc(period["name"])}人物图鉴">')
    sheet.append(f'<title>{esc(period["name"])}人物图鉴 · {esc(period["tagline"])}</title>')
    sheet.append('<desc>古风 2.5D 人物立绘：每位角色含正式与背面双视图，衣冠形制依据真实历史服饰研究；仅用 §6.2 六色板。</desc>')
    sheet.append(f'<g data-layer="header">{header(period, n, sum(1 for x in chars if x.get("gender") == "f"), n * 2, height)}</g>')
    sheet.append('<g data-layer="characters">')
    meta_chars = []
    for i, ch in enumerate(chars):
        col, row = i % COLS, i // COLS
        frag, atlas = cell_svg(period, ch, col, row)
        sheet.append(frag)
        meta_chars.append({
            "id": ch["id"], "slug": ch["slug"], "name": ch["name"], "caption": ch["caption"],
            "gender": ch.get("gender", "m"), "build": ch.get("build", "normal"),
            "tags": ch.get("tags", []), "roleTags": [TAG_LABELS.get(t, t) for t in ch.get("tags", [])],
            "garment": ch["garment"], "source": ch["source"],
            "attire": {k: ch[k] for k in ("hair", "headwear", "collar", "sleeve", "lower", "outer", "armor", "belt", "badge", "waist") if k in ch},
            "props": [x for x in (ch.get("prop"), ch.get("backItem")) if x],
            "colors": {k: ch.get(k, d) for k, d in (("main", "teal"), ("sub", "ink"), ("accent", "gold"))},
            "views": {"front": f"{ch['id']}@front", "back": f"{ch['id']}@back"},
            "cell": {"col": col, "row": row, "x": MARGIN + col * CELL_W, "y": GRID_TOP + row * CELL_H, "w": CELL_W, "h": CELL_H},
            "atlas": atlas,
            "anchor": {"front": [MARGIN + col * CELL_W + ANCHOR_FRONT, GRID_TOP + row * CELL_H + 316],
                       "back": [MARGIN + col * CELL_W + ANCHOR_BACK, GRID_TOP + row * CELL_H + 316]},
            "scale": {"front": SCALE, "back": round(SCALE * 0.94, 3)},
            "groundY": 3,
        })
    sheet.append('</g>')
    sheet.append(sheet_footer(period, n, height))
    sheet.append('</svg>')
    svg = "\n".join(sheet) + "\n"
    meta = {
        "standard": STANDARD, "period": pid, "name": period["name"], "yearRange": period["yearRange"],
        "motif": period["motif"], "motifId": period["motifId"], "tagline": period["tagline"], "basis": period["basis"],
        "projection": {"type": "2.5d-billboard", "ground": "2:1 ellipse", "light": "upper-left", "views": ["front", "back"]},
        "canvas": [CANVAS_W, height],
        "grid": {"cols": COLS, "rows": rows, "cellWidth": CELL_W, "cellHeight": CELL_H, "origin": [MARGIN, GRID_TOP]},
        "scale": {"front": SCALE, "back": round(SCALE * 0.94, 3)},
        "palette": PAL,
        "count": n, "sprites": n * 2,
        "female": sum(1 for x in chars if x.get("gender") == "f"),
        "children": sum(1 for x in chars if x.get("build") == "child"),
        "elders": sum(1 for x in chars if x.get("build") == "elder"),
        "tags": sorted({t for ch in chars for t in ch.get("tags", [])}),
        "characters": meta_chars,
        "reuseRule": "姓氏参数包按 acts[].period 与角色 id／标签引用人物立绘，不复制 SVG；换色只允许从 §6.2 六色板取值",
        "compliance": "仅用 §6.2 六色板；无现代服饰、无支付／内购元素；不涉及疆界与争议地区表达",
        "svg": f"periods/{pid}/characters.svg",
    }
    return svg, meta


def build_preview(metas):
    data = []
    for m in metas:
        data.append({
            "id": m["period"], "name": m["name"], "yearRange": m["yearRange"], "motif": m["motif"],
            "tagline": m["tagline"], "basis": m["basis"], "count": m["count"],
            "female": m["female"], "children": m["children"], "elders": m["elders"],
            "svg": f"{m['period']}/characters.svg",
            "characters": [{"id": c["id"], "name": c["name"], "caption": c["caption"], "gender": c["gender"],
                            "build": c["build"], "tags": c["tags"], "roleTags": c["roleTags"],
                            "garment": c["garment"], "source": c["source"], "props": c["props"]}
                           for c in m["characters"]],
        })
    payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    template = r"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>寻姓 · 七时期人物图鉴总览</title>
<style>
:root{--paper:#F6E7C1;--ochre:#E8C98A;--ink:#3A2C1E;--teal:#4E7778;--cinnabar:#A83424;--gold:#C99A4E}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font-family:STKaiti,KaiTi,SimSun,serif}
header{padding:22px 28px 12px;background:linear-gradient(180deg,rgba(232,201,138,.55),rgba(246,231,193,0));border-bottom:2px solid var(--gold)}
h1{margin:0 0 6px;font-size:28px;letter-spacing:3px}
.lead{margin:0;font-size:13.5px;opacity:.82;font-family:SimSun,FangSong,serif}
.tabs{display:flex;flex-wrap:wrap;gap:8px;padding:14px 28px 6px}
.tab{border:1px solid var(--gold);background:rgba(232,201,138,.35);color:var(--ink);font-family:inherit;font-size:15px;padding:7px 16px;border-radius:2px;cursor:pointer;letter-spacing:1px}
.tab small{font-size:11px;opacity:.7;margin-left:6px}
.tab.active{background:var(--cinnabar);color:var(--paper);border-color:var(--cinnabar)}
.toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:8px 28px 4px;font-family:SimSun,FangSong,serif;font-size:13px}
.toolbar input{font-family:inherit;font-size:13px;padding:6px 10px;border:1px solid var(--gold);background:rgba(255,255,255,.35);color:var(--ink);width:220px;outline:none}
.toolbar .hint{opacity:.65}
.meta{padding:4px 28px 10px;font-family:SimSun,FangSong,serif;font-size:13px;line-height:1.7}
.meta b{color:var(--cinnabar);font-weight:600}
.stage-wrap{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;padding:6px 28px 26px;align-items:start}
.stage{border:1px solid var(--gold);background:var(--paper);overflow:auto;max-height:78vh}
.stage iframe{display:block;width:100%;height:78vh;border:0}
.side{border:1px solid var(--gold);background:rgba(232,201,138,.22);padding:12px 14px;font-family:SimSun,FangSong,serif;font-size:13px;line-height:1.65;max-height:78vh;overflow:auto}
.side h3{margin:0 0 6px;font-family:STKaiti,KaiTi,SimSun,serif;font-size:17px;color:var(--cinnabar)}
.side .item{padding:6px 0;border-bottom:1px dashed rgba(58,44,30,.25)}
.side .item:last-child{border-bottom:0}
.side .nm{font-family:STKaiti,KaiTi,SimSun,serif;font-size:15px}
.side .tag{display:inline-block;font-size:11px;color:var(--teal);border:1px solid rgba(78,119,120,.55);padding:0 4px;margin-left:4px;border-radius:2px}
.roster{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;padding:0 28px 30px}
.card{border:1px solid rgba(201,154,78,.75);background:rgba(246,231,193,.8);padding:9px 11px;font-family:SimSun,FangSong,serif;font-size:12.5px;line-height:1.55;cursor:pointer;transition:background .15s,transform .15s}
.card:hover{background:rgba(232,201,138,.55);transform:translateY(-1px)}
.card .cn{font-family:STKaiti,KaiTi,SimSun,serif;font-size:17px;color:var(--ink)}
.card .cap{color:var(--teal)}
.card .src{color:rgba(58,44,30,.65);font-size:11.5px;margin-top:3px}
.card .tagline{display:inline-block;font-size:11px;color:var(--cinnabar);border:1px solid rgba(168,52,36,.4);padding:0 4px;margin:2px 3px 0 0}
footer{padding:14px 28px 28px;font-family:SimSun,FangSong,serif;font-size:12px;opacity:.72;line-height:1.7;border-top:1px solid rgba(201,154,78,.6)}
@media(max-width:900px){.stage-wrap{grid-template-columns:1fr}.stage iframe{height:62vh}.side{max-height:none}}
</style></head>
<body>
<header>
  <h1>寻姓：九州迁徙录 · 七时期人物图鉴</h1>
  <p class="lead">古风 2.5D 立绘（前／背双视图）· 衣冠形制据出土文物与传世文献 · 仅用六色板 · 各姓氏参数包按时期与角色标签复用</p>
</header>
<div class="tabs" id="tabs"></div>
<div class="toolbar">
  <span class="hint">检索</span><input id="q" type="search" placeholder="角色／形制／标签／出处">
  <span class="hint" id="stat"></span>
</div>
<div class="meta" id="meta"></div>
<div class="stage-wrap">
  <div class="stage"><iframe id="frame" title="人物图鉴"></iframe></div>
  <aside class="side" id="side"></aside>
</div>
<div class="roster" id="roster"></div>
<footer>
  资料依据：各时期参考条目列于侧栏与 JSON（<code>periods/&lt;period&gt;/characters.json</code>）；服饰形制对照《中国服饰史》通识与出土文物、传世绘画，具体出处逐角色标注。<br>
  资产契约：<code>assets/periods/&lt;period&gt;/characters.svg</code> 为可视图集，<code>characters.json</code> 给出图集坐标、锚点、缩放与标签；姓氏参数包仅填 <code>period</code> 与角色 id／标签，不复制资产。合规：仅用六色板，无现代服饰与内购元素，不涉及疆界表达。
</footer>
<script>
const DATA = __DATA__;
const TAG = __TAGS__;
let cur = 0, query = "";
const tabs = document.getElementById("tabs"), frame = document.getElementById("frame");
const side = document.getElementById("side"), roster = document.getElementById("roster");
const meta = document.getElementById("meta"), stat = document.getElementById("stat"), q = document.getElementById("q");
function el(tag, cls, txt){const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e;}
function yearText(p){
  const y=p.yearRange;
  if(y[0]==null) return "上古—前2070";
  if(y[1]<0) return "前"+(-y[0])+"—前"+(-y[1]);
  if(y[0]<0) return "前"+(-y[0])+"—"+y[1];
  return y[0]+"—"+y[1];
}
function renderTabs(){
  tabs.innerHTML="";
  DATA.forEach((p,i)=>{
    const b=el("button","tab"+(i===cur?" active":"")); b.appendChild(document.createTextNode(p.name));
    const s=el("small",null,p.count+"位"); b.appendChild(s);
    b.onclick=()=>{cur=i; query=""; q.value=""; render();}; tabs.appendChild(b);
  });
}
function render(){
  const p=DATA[cur];
  renderTabs();
  frame.src=p.svg;
  meta.innerHTML="";
  meta.appendChild(el("b",null,p.name+"　"));
  meta.appendChild(document.createTextNode(yearText(p)+"　｜　"+p.tagline+"　｜　"+p.motif+"　｜　角色 "+p.count+"（女眷 "+p.female+" · 童蒙 "+p.children+" · 耆老 "+(p.elders!=null?p.elders:"—")+"）"));
  meta.appendChild(el("br"));
  meta.appendChild(document.createTextNode("参考依据："+p.basis));
  const list=p.characters.filter(ch=>{
    if(!query) return true; const k=query.toLowerCase();
    return [ch.name,ch.caption,ch.garment,ch.source,ch.roleTags.join(" "),ch.props.join(" ")].join(" ").toLowerCase().includes(k);
  });
  stat.textContent="显示 "+list.length+" / "+p.count+" 位";
  side.innerHTML=""; side.appendChild(el("h3",null,"本时期人物"));
  list.forEach(ch=>{
    const d=el("div","item");
    const nm=el("div","nm",ch.name);
    ch.roleTags.slice(0,2).forEach(t=>nm.appendChild(el("span","tag",t)));
    d.appendChild(nm);
    d.appendChild(el("div",null,ch.caption));
    d.appendChild(el("div",null,"形制："+ch.garment));
    d.appendChild(el("div",null,"出处："+ch.source));
    side.appendChild(d);
  });
  roster.innerHTML="";
  list.forEach(ch=>{
    const c=el("div","card"); c.title="点击定位到图集";
    c.appendChild(el("div","cn",ch.name));
    c.appendChild(el("div","cap",ch.caption));
    const tg=el("div"); ch.roleTags.forEach(t=>tg.appendChild(el("span","tagline",t))); c.appendChild(tg);
    c.appendChild(el("div",null,"形制："+ch.garment));
    c.appendChild(el("div","src","出处："+ch.source+(ch.props.length?"　器物："+ch.props.join("／"):"")));
    c.onclick=()=>locate(ch.id);
    roster.appendChild(c);
  });
}
function locate(id){
  try{
    const doc=frame.contentDocument;
    if(!doc) return;
    const g=doc.querySelector('[data-char-id="'+id+'"]');
    if(g){ g.scrollIntoView({block:"center",inline:"center",behavior:"smooth"}); }
  }catch(e){}
}
q.addEventListener("input",()=>{query=q.value.trim(); render();});
render();
</script>
</body></html>
"""
    tags = json.dumps(TAG_LABELS, ensure_ascii=False).replace("</", "<\\/")
    return template.replace("__DATA__", payload).replace("__TAGS__", tags)


def update_manifest(metas, preview_rel):
    mpath = ASSETS / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))
    by_id = {m["period"]: m for m in metas}
    for p in manifest.get("periods", []):
        if p["id"] in by_id:
            p.setdefault("assets", {})["characters"] = f"periods/{p['id']}/characters.svg"
            p["assets"]["charactersMeta"] = f"periods/{p['id']}/characters.json"
    manifest["characters"] = {
        "standard": STANDARD,
        "preview": preview_rel,
        "generator": "tools/generate_characters.py",
        "artModule": "tools/char_art.py",
        "projection": "2.5D billboard (upright figure on 2:1 ground ellipse, upper-left light, front/back views)",
        "canvas": [CANVAS_W, CANVAS_H],
        "grid": {"cols": COLS, "rows": (max(m["count"] for m in metas) + COLS - 1) // COLS, "cellWidth": CELL_W, "cellHeight": CELL_H},
        "periods": {
            m["period"]: {
                "name": m["name"], "svg": f"periods/{m['period']}/characters.svg",
                "json": f"periods/{m['period']}/characters.json",
                "characters": m["count"], "sprites": m["sprites"],
                "female": m["female"], "children": m["children"], "elders": m["elders"],
            } for m in metas
        },
        "totals": {
            "periods": len(metas), "characters": sum(m["count"] for m in metas),
            "sprites": sum(m["sprites"] for m in metas),
            "female": sum(m["female"] for m in metas),
        },
        "reuseRule": "姓氏参数包只填 acts[].period 与角色 id／标签，不复制人物 SVG；换色仅允许 §6.2 六色板",
        "compliance": "仅用 §6.2 六色板；无现代服饰与支付接口；不涉及疆界表达",
    }
    mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    only = None
    if len(sys.argv) > 2 and sys.argv[1] == "--period":
        only = sys.argv[2]
    metas = []
    for period in PERIODS:
        pid = period["id"]
        if not ROSTERS[pid]:
            continue
        if only and pid != only:
            # still need meta for manifest/preview: load existing json if present
            jp = ASSETS / "periods" / pid / "characters.json"
            if jp.exists():
                metas.append(json.loads(jp.read_text(encoding="utf-8")))
            continue
        svg, meta = gen_period(period)
        d = ASSETS / "periods" / pid
        d.mkdir(parents=True, exist_ok=True)
        (d / "characters.svg").write_text(svg, encoding="utf-8")
        (d / "characters.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        metas.append(meta)
        print(f"  {pid}: {meta['count']} characters, {meta['sprites']} sprites, {len(svg) // 1024} KB")
    if only:
        return
    cdir = ASSETS / "periods"
    cdir.mkdir(parents=True, exist_ok=True)
    page = build_preview(metas)
    (cdir / "characters_preview.html").write_text(page, encoding="utf-8")
    update_manifest(metas, "periods/characters_preview.html")
    print(f"generated {len(metas)} period sheets, {sum(m['count'] for m in metas)} characters, "
          f"{sum(m['sprites'] for m in metas)} sprites + periods/characters_preview.html, updated manifest.json")


if __name__ == "__main__":
    main()
