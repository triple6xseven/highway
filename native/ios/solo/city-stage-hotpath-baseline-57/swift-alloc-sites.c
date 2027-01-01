#define _GNU_SOURCE
#include <dlfcn.h>
#include <link.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <fcntl.h>
#include <string.h>
// Direct Swift runtime allocation-callsite attribution only. Preserve the
// exact original allocation and return. This is supplementary host evidence,
// not all allocations nor accurate timing; no capture of heap contents.
static uintptr_t bias,lo,hi;
static void *(*real_alloc)(const void*,size_t,size_t);
static __thread int resolving=0;
struct row {uintptr_t site;uint64_t calls,bytes;};
static struct row rows[65536];static uint64_t dropped=0,other=0,otherbytes=0;
static int mapping(struct dl_phdr_info *p,size_t n,void *ud){(void)n;(void)ud;if(p->dlpi_name&&p->dlpi_name[0])return 0;bias=p->dlpi_addr;for(int i=0;i<p->dlpi_phnum;i++){const ElfW(Phdr)*x=&p->dlpi_phdr[i];if(x->p_type==PT_LOAD&&(x->p_flags&PF_X)){lo=bias+x->p_vaddr;hi=lo+x->p_memsz;return 1;}}return 0;}
__attribute__((constructor)) static void start(void){dl_iterate_phdr(mapping,0);real_alloc=dlsym(RTLD_NEXT,"swift_allocObject");}
__attribute__((noinline)) void *swift_allocObject(const void *metadata,size_t n,size_t alignMask){
 if(!real_alloc){if(resolving)_exit(90);resolving=1;real_alloc=dlsym(RTLD_NEXT,"swift_allocObject");resolving=0;if(!real_alloc)_exit(91);}
 void *p=real_alloc(metadata,n,alignMask);uintptr_t pc=(uintptr_t)__builtin_return_address(0);
 if(p&&pc>=lo&&pc<hi){uintptr_t a=pc-bias;size_t h=((a>>3)*UINT64_C(11400714819323198485))&65535;
  for(int j=0;j<64;j++,h=(h+1)&65535){uintptr_t old=__atomic_load_n(&rows[h].site,__ATOMIC_RELAXED);if(!old){uintptr_t expect=0;__atomic_compare_exchange_n(&rows[h].site,&expect,a,0,__ATOMIC_RELAXED,__ATOMIC_RELAXED);old=__atomic_load_n(&rows[h].site,__ATOMIC_RELAXED);}if(old==a){__atomic_fetch_add(&rows[h].calls,1,__ATOMIC_RELAXED);__atomic_fetch_add(&rows[h].bytes,n,__ATOMIC_RELAXED);return p;}}
  __atomic_fetch_add(&dropped,1,__ATOMIC_RELAXED);
 }else if(p){__atomic_fetch_add(&other,1,__ATOMIC_RELAXED);__atomic_fetch_add(&otherbytes,n,__ATOMIC_RELAXED);}return p;
}
__attribute__((destructor)) static void done(void){const char *p=getenv("HW_ALLOC_SITE_OUTPUT");if(!p)return;int fd=open(p,O_WRONLY|O_CREAT|O_EXCL|O_CLOEXEC,0600);if(fd<0)return;dprintf(fd,"DIRECT_SWIFT_ALLOC_CALLSITE dropped=%llu runtimeOther=%llu bytes=%llu\n",(unsigned long long)dropped,(unsigned long long)other,(unsigned long long)otherbytes);for(int i=0;i<65536;i++)if(rows[i].site)dprintf(fd,"%llx %llu %llu\n",(unsigned long long)rows[i].site,(unsigned long long)rows[i].calls,(unsigned long long)rows[i].bytes);close(fd);}
