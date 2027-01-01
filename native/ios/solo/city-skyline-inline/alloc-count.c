#define _GNU_SOURCE
#include <stdint.h>
#include <stddef.h>
#include <stdlib.h>
#include <errno.h>
// Linux/glibc-only host measurement. This shared library is linked and
// preloaded so Swift's shared runtime allocator calls reach this counter.
extern void *__libc_malloc(size_t);extern void *__libc_calloc(size_t,size_t);extern void *__libc_realloc(void*,size_t);extern void *__libc_memalign(size_t,size_t);
static _Thread_local uint64_t counter=0,bytesRequested=0;
static _Thread_local int enabled=0;
static inline void hit(void *p,size_t n){if(enabled&&p&&n){counter++;bytesRequested+=n;}}
void *malloc(size_t n){void *p=__libc_malloc(n);hit(p,n);return p;}
void *calloc(size_t n,size_t s){void *p=__libc_calloc(n,s);hit(p,n*s);return p;}
void *realloc(void *old,size_t n){void *p=__libc_realloc(old,n);hit(p,n);return p;}
void *memalign(size_t a,size_t n){void *p=__libc_memalign(a,n);hit(p,n);return p;}
void *aligned_alloc(size_t a,size_t n){void *p=__libc_memalign(a,n);hit(p,n);return p;}
int posix_memalign(void **out,size_t a,size_t n){if(a<sizeof(void*)||a%sizeof(void*)||(a&(a-1)))return EINVAL;void *p=__libc_memalign(a,n);if(!p)return ENOMEM;*out=p;hit(p,n);return 0;}
void skylineCountBegin(void){counter=0;bytesRequested=0;enabled=1;}
uint64_t skylineCountEnd(void){enabled=0;return counter;}
uint64_t skylineCountBytes(void){return bytesRequested;}
// External complete-payload checksum, same sink as ordinary timing pass.
__attribute__((noinline)) uint64_t skylineConsume(const void *src,size_t bytes) {const uint32_t *p=(const uint32_t *)src;uint64_t sum=0;for(size_t i=0;i<bytes/4;i++)sum+=((uint64_t)p[i] ^ (i*UINT64_C(2654435761)));return sum ^ bytes;}
