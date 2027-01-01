#include <stdlib.h>
#include <stdint.h>
#include <stdio.h>
extern void skylineCountBegin(void);extern uint64_t skylineCountEnd(void);extern uint64_t skylineCountBytes(void);
int main(void){void *(*volatile f)(size_t)=malloc;void *p;skylineCountBegin();p=f(1024);if(!p)return 1;uint64_t n=skylineCountEnd(),b=skylineCountBytes();free(p);printf("ALLOC_INTERPOSER_SANITY count=%llu bytes=%llu\n",(unsigned long long)n,(unsigned long long)b);return n==1&&b==1024?0:2;}
