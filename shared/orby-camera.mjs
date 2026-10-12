// Reserve the full articulated silhouette, including the waving hands and
// feelers. Portrait canvases need more distance than square/wide canvases.
export function orbyCameraDistance(width,height,fov=37){
 const aspect=Math.max(.1,width/Math.max(1,height)),tangent=Math.tan(fov*Math.PI/360);
 return Math.max(1.45/(tangent*aspect),1.25/tangent)+.65;
}
