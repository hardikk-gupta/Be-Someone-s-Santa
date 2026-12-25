import assert from 'node:assert/strict';
import {SnowFloor} from '../imported/website/js/snowfloor.js';
import * as T from 'three';
const f=new SnowFloor(),before=f.h.reduce((a,b)=>a+b,0);
const moved=f.sweep(new T.Vector3(-2,0,3),new T.Vector3(2,0,3));
assert(moved>0);assert(Math.min(...f.h)<.25);assert(Math.max(...f.h)>.42);assert(Math.abs(f.h.reduce((a,b)=>a+b,0)-before)<.01);
for(let i=0;i<20;i++)f.step(.1);assert(f.tex.version>1);assert(f.ray(new T.Ray(new T.Vector3(0,3,3),new T.Vector3(0,-1,0))));
console.log('Snow brush transfers material into visible ridges; snowfall accumulates and texture updates.');
