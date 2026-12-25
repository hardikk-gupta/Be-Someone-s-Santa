import * as T from 'three';
const loader = new T.TextureLoader(), textures = new Map();
T.Cache.enabled = true;
export const tex = (name, srgb, repeat) => { const key = [name, !!srgb, repeat||0].join(':'); if (textures.has(key)) return textures.get(key); const t = loader.load('tex/' + name + '.webp'); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(repeat); } t.anisotropy = 2; textures.set(key,t); return t; };
