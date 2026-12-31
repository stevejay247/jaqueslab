importScripts('engine.js');
self.onmessage=({data})=>self.postMessage(optimise(data.days,data.people,data.mode));
