import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Vector3} from 'three';
import {createOrby} from '../shared/orby-model.mjs';
import {orbyStates} from '../shared/orby-character.mjs';
import {orbyCameraDistance} from '../shared/orby-camera.mjs';
test('the full articulated rig stays inside portrait, square and wide canvases',()=>{
 const rig=createOrby();
 try{for(const [width,height] of [[65,95],[80,108],[100,108],[150,170],[200,210],[200,100]]){
  const camera=new PerspectiveCamera(37,width/height,.1,20);camera.position.set(0,.15,orbyCameraDistance(width,height));camera.updateMatrixWorld();
  for(const state of orbyStates)for(const time of [0,.3,1,5.7,20])for(const gaze of [-1,1]){
   for(let i=0;i<30;i++)rig.update(state,time,.05,{x:gaze,y:gaze,level:1});
   rig.root.updateMatrixWorld(true);const box=new Box3().setFromObject(rig.root);
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const point=new Vector3(x,y,z).project(camera);assert(Math.abs(point.x)<.98&&Math.abs(point.y)<.98,`${state} clipped at ${width}x${height}: ${point.x},${point.y}`);
   }
  }
 }}finally{rig.dispose();}
});
