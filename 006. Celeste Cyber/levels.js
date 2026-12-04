const p = (x, y, w, h = 14, kind = "platform") => ({ x, y, w, h, kind, oneWay: true });
const spike = (x, y, w, h = 14) => ({ x, y, w, h });

export const levels = [
  {
    name: "BOOT SEQUENCE", difficulty: "VERY EASY", height: 1280, start: { x: 70, y: 1096 }, goal: { x: 785, y: 92 },
    platforms: [p(0,1260,960,80),p(35,1120,270),p(310,1050,300),p(590,980,300),p(300,910,300),p(40,840,280),p(320,770,300),p(600,700,300),p(300,630,300),p(40,560,280),p(320,490,300),p(600,420,300),p(320,350,300),p(40,280,280),p(320,210,300),p(700,145,240)],
    spikes: [],
    crystals: [{x:330,y:1030},{x:675,y:655},{x:440,y:905},{x:535,y:280}], berries: [{x:210,y:895},{x:792,y:145}],
    springs: [], crumble: [], lasers: []
  },
  {
    name: "NEON VENT", difficulty: "EASY", height: 1330, start: { x: 805, y: 1146 }, goal: { x: 130, y: 92 },
    platforms: [p(0,1310,960,80),p(680,1170,240),p(430,1045,200),p(660,920,190),p(390,795,210),p(130,670,210),p(385,545,190),p(640,420,210),p(395,295,205),p(65,145,215)],
    spikes: [spike(640,1156,30),spike(370,1031,34),spike(595,906,34),spike(360,656,30),spike(610,406,34),spike(365,281,30)],
    crystals: [{x:488,y:1015},{x:700,y:390}], berries: [{x:190,y:640},{x:102,y:112}],
    springs: [p(632,1156,36,14,"spring"),p(335,531,36,14,"spring")],
    crumble: [p(445,781,62,14,"crumble"),p(220,656,64,14,"crumble")],
    lasers: [{x:170,y:630,w:190,h:5,axis:"x",range:90,speed:80,phase:0},{x:485,y:385,w:150,h:5,axis:"y",range:55,speed:70,phase:2}]
  },
  {
    name: "FRACTURE CORE", difficulty: "HARD", height: 1370, start: { x: 80, y: 1176 }, goal: { x: 795, y: 92 },
    platforms: [p(0,1350,960,80),p(35,1200,190),p(300,1075,190),p(555,950,190),p(335,825,190),p(90,700,190),p(350,575,190),p(620,450,190),p(400,325,190),p(720,200,190)],
    spikes: [spike(235,1186,46),spike(500,1061,32),spike(310,811,32),spike(555,436,45),spike(370,311,28)],
    crystals: [{x:340,y:1045},{x:670,y:420}], berries: [{x:140,y:665},{x:780,y:110}],
    springs: [p(260,1061,34,14,"spring"),p(314,686,36,14,"spring")],
    crumble: [p(600,936,58,14,"crumble"),p(388,561,62,14,"crumble"),p(460,311,64,14,"crumble")],
    lasers: [{x:490,y:910,w:110,h:5,axis:"x",range:100,speed:95,phase:1.4}]
  },
  {
    name: "GHOST PROTOCOL", difficulty: "VERY HARD", height: 1400, start: { x: 820, y: 1206 }, goal: { x: 110, y: 92 },
    platforms: [p(0,1380,960,80),p(690,1230,235),p(420,1105,200),p(150,980,205),p(400,855,190),p(665,730,205),p(420,605,190),p(150,480,210),p(430,355,190),p(170,255,190),p(60,145,210)],
    spikes: [spike(650,1216,36),spike(370,1091,32),spike(350,841,32),spike(625,716,34),spike(370,591,34),spike(385,341,32)],
    crystals: [{x:460,y:1075},{x:700,y:700}], berries: [{x:210,y:945},{x:100,y:112}],
    springs: [p(626,716,36,14,"spring"),p(355,466,36,14,"spring")],
    crumble: [p(155,966,62,14,"crumble"),p(450,841,60,14,"crumble"),p(466,341,62,14,"crumble")],
    lasers: [{x:650,y:1170,w:5,h:50,axis:"y",range:70,speed:90,phase:0},{x:415,y:570,w:150,h:5,axis:"x",range:110,speed:85,phase:2}]
  },
  {
    name: "TOWER HEART", difficulty: "NEAR-IMPOSSIBLE", height: 1450, start: { x: 70, y: 1256 }, goal: { x: 790, y: 105 },
    platforms: [p(0,1430,960,80),p(45,1280,200),p(260,1140,115),p(620,860,105),p(480,720,110),p(260,580,100),p(610,300,105),p(790,160,140)],
    spikes: [spike(192,1266,40),spike(260,1126,30),spike(555,986,32),spike(620,846,30),spike(555,706,30),spike(260,566,30),spike(540,426,30),spike(610,286,30)],
    crystals: [{x:315,y:1110},{x:745,y:270}], berries: [{x:520,y:680},{x:850,y:110}],
    springs: [],
    crumble: [p(490,1000,110,14,"crumble"),p(470,440,100,14,"crumble")],
    lasers: [{x:370,y:1080,w:110,h:5,axis:"x",range:105,speed:115,phase:0},{x:600,y:800,w:110,h:5,axis:"x",range:90,speed:120,phase:1.7},{x:345,y:520,w:130,h:5,axis:"y",range:55,speed:125,phase:.8},{x:680,y:230,w:100,h:5,axis:"x",range:60,speed:130,phase:2.4}]
  }
];
