// GLSL TOP. One raw 2D XYZ EXR and one room-oriented cubemap.
// Set the eye in room meters to match the cubemap capture position.
out vec4 fragColor;
const vec3 eyeRoom = vec3(0.0,1.55,-3.15);
void main(){
    vec4 point = texture(sTD2DInputs[0],vUV.st);
    vec3 dir = normalize(point.xyz-eyeRoom);
    vec3 rgb = texture(sTDCubeInputs[0],dir).rgb;
    fragColor=TDOutputSwizzle(vec4(rgb*point.a,1.0));
}
