import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function localDb(){
 const db=new DatabaseSync(':memory:');
 for(let name of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+name,'utf8'));
 return {prepare(sql){let params=[];return {bind(...x){params=x;return this},async first(){return db.prepare(sql).get(...params)||null},async all(){return {results:db.prepare(sql).all(...params)}},async run(){return db.prepare(sql).run(...params)}}}}
}
