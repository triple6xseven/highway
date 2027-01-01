#include <stdint.h>
#include <stddef.h>
#include <stdlib.h>
// Read complete payload so optimized Swift cannot discard interior packed
// words. Equal independent sink in both baseline and candidate timed loops.
__attribute__((noinline)) uint64_t skylineConsume(const void *src,size_t bytes) {
  const uint32_t *p=(const uint32_t *)src; uint64_t sum=0;
  for(size_t i=0;i<bytes/4;i++)sum+=((uint64_t)p[i] ^ (i*UINT64_C(2654435761)));
  return sum ^ bytes;
}
#ifdef COUNT_ALLOC
// Linux/glibc-only observed malloc-family counter. Not an iOS allocation
// claim; no timing results used from instrumented pass.
extern void *__libc_malloc(size_t);extern void *__libc_calloc(size_t,size_t);extern void *__libc_realloc(void*,size_t);
static _Thread_local uint64_t counter=0;
static _Thread_local int enabled=0;
void *malloc(size_t n){void *p=__libc_malloc(n);if(enabled&&p&&n)counter++;return p;}
void *calloc(size_t n,size_t s){void *p=__libc_calloc(n,s);if(enabled&&p&&n&&s)counter++;return p;}
void *realloc(void *old,size_t n){void *p=__libc_realloc(old,n);if(enabled&&p&&n)counter++;return p;}
void skylineCountBegin(void){counter=0;enabled=1;}
uint64_t skylineCountEnd(void){enabled=0;return counter;}
#else
void skylineCountBegin(void){}
uint64_t skylineCountEnd(void){return 0;}
#endif
