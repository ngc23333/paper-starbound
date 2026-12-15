export const MUSIC_LICENSE='https://creativecommons.org/licenses/by/4.0/';
export const MUSIC_USAGE='https://www.scottbuckley.com.au/library/using-this-music/';
export const MUSIC_TRACKS=[
 {id:0,chapter:'星空',title:'Adrift Among Infinite Stars',file:'assets/music/space-adrift.mp3',slug:'adrift-among-infinite-stars'},
 {id:1,chapter:'朝霞',title:'Amberlight',file:'assets/music/dawn-amberlight.mp3',slug:'amberlight'},
 {id:2,chapter:'晴空',title:'Born Of The Sky',file:'assets/music/clear-born-of-the-sky.mp3',slug:'born-of-the-sky'},
 {id:3,chapter:'雨夜',title:'In This Moment',file:'assets/music/rain-in-this-moment.mp3',slug:'in-this-moment'},
 {id:4,chapter:'雾天',title:'In Search Of Solitude',file:'assets/music/mist-in-search-of-solitude.mp3',slug:'in-search-of-solitude'},
 {id:5,chapter:'晚霞',title:'With These Hands',file:'assets/music/sunset-with-these-hands.mp3',slug:'with-these-hands'},
 {id:6,chapter:'雪夜',title:'Computations in a Snowstorm',file:'assets/music/snow-computations.mp3',slug:'computations'},
 {id:7,chapter:'梦境',title:'Reverie',file:'assets/music/dream-reverie.mp3',slug:'reverie'}
].map(track=>Object.freeze({...track,artist:'Scott Buckley',source:'https://www.scottbuckley.com.au/library/'+track.slug+'/',license:MUSIC_LICENSE,licenseName:'CC BY 4.0',mix:'Full Mix'}));
