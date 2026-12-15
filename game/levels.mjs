// All eight chapters share the tested traversal grammar; the eighth is a secret.
export const LEVELS=[
 {id:0,name:'星空',subtitle:'启航码头',theme:'space',shape:'star5',symbol:'★',collectibleName:'五芒星',description:'在群星之间，点亮第一段归途。',palette:{skyTop:'#081d2d',skyBottom:'#265563',haze:'#71b9b3',ground:'#28464b',edge:'#a0e1ce',accent:'#ffd079'}},
 {id:1,name:'朝霞',subtitle:'曙光云海',theme:'dawn',shape:'sun8',symbol:'☀',collectibleName:'曙光星',description:'踏过橙粉云海，把黎明装进提灯。',palette:{skyTop:'#b86784',skyBottom:'#f4bf83',haze:'#fbd4b4',ground:'#816d77',edge:'#ffe4ad',accent:'#ffe5a0'}},
 {id:2,name:'晴空',subtitle:'风之浮岛',theme:'clear',shape:'diamond',symbol:'◆',collectibleName:'风棱星',description:'沿着白云与风，抵达晴空的另一端。',palette:{skyTop:'#287ead',skyBottom:'#b7e1e6',haze:'#eaf8ed',ground:'#507d7b',edge:'#d3edb4',accent:'#fff4b7'}},
 {id:3,name:'雨夜',subtitle:'听雨旧城',theme:'rain',shape:'drop',symbol:'♦',collectibleName:'雨滴星',description:'雨声掩住了旧城里一朵花的低语。',palette:{skyTop:'#0c1635',skyBottom:'#294861',haze:'#778cac',ground:'#263c50',edge:'#8bb9d6',accent:'#8fe8ff'},clue:{id:'rain-flower',name:'听雨花',platformId:3,offset:100,yOffset:-72}},
 {id:4,name:'雾天',subtitle:'无名森林',theme:'mist',shape:'flower6',symbol:'✿',collectibleName:'花瓣星',description:'雾气深处，有人留下了一只未署名的木匣。',palette:{skyTop:'#668884',skyBottom:'#bccbb5',haze:'#d8dfc8',ground:'#4b6257',edge:'#d7d7a8',accent:'#f1dc9b'},clue:{id:'mist-chest',name:'无名匣',platformId:5,offset:110,yOffset:-72}},
 {id:5,name:'晚霞',subtitle:'余晖山谷',theme:'sunset',shape:'crescent',symbol:'☾',collectibleName:'弦月星',description:'跟着归鸟，把最后一抹暖光留住。',palette:{skyTop:'#65427c',skyBottom:'#f3a16f',haze:'#edb8a6',ground:'#69536c',edge:'#f3bb9a',accent:'#ffdb91'}},
 {id:6,name:'雪夜',subtitle:'眠霜之境',theme:'snow',shape:'snowflake',symbol:'❄',collectibleName:'霜雪星',description:'雪中沉睡的冰晶，似乎记得另外两个声音。',palette:{skyTop:'#101f41',skyBottom:'#3b6582',haze:'#a7c7de',ground:'#3d5773',edge:'#ebf4ff',accent:'#c1f3ff'},clue:{id:'snow-crystal',name:'眠霜晶',platformId:7,offset:110,yOffset:-72}},
 {id:7,name:'梦境',subtitle:'紫色回声',theme:'dream',shape:'hollowstar',symbol:'✧',collectibleName:'回声星',description:'路面忽然失去重量，你落进了星光背面的梦。',palette:{skyTop:'#211039',skyBottom:'#694896',haze:'#b49bdb',ground:'#51416c',edge:'#d6c2ff',accent:'#edbcff'}}
];
export const DIPPER=[
 {name:'天枢',x:76,y:63},{name:'天璇',x:99,y:130},{name:'天玑',x:201,y:142},{name:'天权',x:236,y:75},
 {name:'玉衡',x:309,y:62},{name:'开阳',x:376,y:96},{name:'摇光',x:443,y:119}
];
export const DIPPER_EDGES=[[0,1],[1,2],[2,3],[3,0],[3,4],[4,5],[5,6]];
export const CLUE_IDS=['rain-flower','mist-chest','snow-crystal'];
