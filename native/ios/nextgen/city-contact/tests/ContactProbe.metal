#include "../CityGroundContact.metalh"
using namespace metal;
kernel void contactProbe(constant city_contact::Uniform& u [[buffer(0)]],device const float4* points [[buffer(1)]],device float* out [[buffer(2)]],uint i [[thread_position_in_grid]]) {
    out[i]=city_contact::visibility(points[i].xyz,u);
}
