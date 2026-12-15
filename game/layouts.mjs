/** Distinct route grammars. Platform order is also the demo's preferred route, unless route says otherwise. */
const solid=(x,y,w,h=38,kind='solid')=>({x,y,w,h,kind});
const ice=(x,y,w)=>solid(x,y,w,42,'ice');
const ferry=(baseX,y,w,amplitude,speed=.34)=>({x:baseX-amplitude,y,w,h:24,kind:'moving',baseX,baseY:y,motion:{axis:'x',amplitude,speed,phase:-Math.PI/2}});
const layouts=[
 {platforms:[solid(-100,580,760,155),solid(780,510,360),solid(1250,435,360),solid(1740,520,390,42),solid(2260,445,360),solid(2740,370,380,42),solid(3250,475,410,42),solid(3790,400,380),solid(4300,510,650,180)],enemyPlatforms:[2,4,6],checkpoints:[3,6]},
 {platforms:[solid(-100,610,620,130),solid(610,535,230),solid(930,460,220),solid(1240,385,260),solid(1600,500,390),solid(2090,420,240),solid(2430,340,250),solid(2780,260,300),solid(3190,350,600,130)],enemyPlatforms:[4,7],checkpoints:[3,6]},
 {platforms:[solid(-100,580,650,130),solid(650,475,340),solid(650,625,380),solid(1080,390,330),solid(1140,625,360),solid(1510,480,420),solid(1590,650,300),solid(2050,405,360),solid(2530,510,650,150)],route:[0,1,3,5,7,8],alternateRoute:[0,2,4,5,7,8],enemyPlatforms:[5,7],checkpoints:[5,7],starCounts:[2,1,1,1,1,2,0,2,2]},
 {platforms:[solid(-100,620,620,120),solid(620,560,360),solid(1080,600,400),solid(1580,520,480),solid(2160,580,420),solid(2680,500,360),solid(3140,560,420),solid(3660,480,360),solid(4120,550,620,130)],enemyPlatforms:[],checkpoints:[3,6],cluePlatformId:3,rainColumns:[[1,160],[2,220],[4,200],[6,200],[7,180]]},
 {platforms:[solid(-100,580,760,140),ferry(1320,540,220,600),solid(2180,515,400),ferry(3300,475,220,660,.31),solid(4220,445,380),ferry(5290,420,220,630,.33),solid(6180,410,700,140)],enemyPlatforms:[],checkpoints:[2,4],cluePlatformId:4,starCounts:[2,2,2,2,1,2,1]},
 {platforms:[solid(-100,350,620,140),solid(610,405,250),solid(960,465,280),solid(1340,525,360),solid(1800,460,260),solid(2170,525,300),solid(2580,585,330),solid(3000,505,320),solid(3430,580,560,140)],enemyPlatforms:[2,4,7],enemySpeed:76,checkpoints:[3,6]},
 {platforms:[solid(-100,580,650,140),ice(650,510,500),ice(1250,590,400),solid(1750,505,350),ice(2210,430,480),ice(2810,510,420),solid(3340,430,360),ice(3800,355,440),solid(4340,460,700,140)],enemyPlatforms:[3,6],checkpoints:[3,6],cluePlatformId:7},
 {platforms:[solid(-100,600,560,140),solid(540,510,230),solid(850,420,250),solid(1180,330,250),solid(1510,240,300),solid(1910,330,270),solid(2270,420,300),solid(2660,330,260),solid(3020,240,320),solid(3440,330,650,140)],enemyPlatforms:[6],checkpoints:[4,7],starCounts:[2,1,1,1,2,1,1,1,1,1]}
];

export function createLayout(levelIndex=0){
 const source=layouts[levelIndex]||layouts[0];
 const platforms=source.platforms.map((p,id)=>({...p,id,baseX:p.baseX??p.x,baseY:p.baseY??p.y,motion:p.motion?{...p.motion}:undefined,dx:0,dy:0,checkpoint:(source.checkpoints||[]).includes(id)}));
 const last=platforms.at(-1);
 return {...source,platforms,route:source.route?[...source.route]:platforms.map(p=>p.id),
   starCounts:source.starCounts||platforms.map((p,i)=>[0,3,6].includes(i)?2:1),
   gate:{x:last.x+last.w-200,y:last.y},width:last.x+last.w+100};
}
