// Linux-only optimized host gate. Linker wrappers count direct Swift runtime
// heap-object/slow-allocation calls from the compiled executable, not process RSS.
#include <stddef.h>
#include <stdint.h>
static _Thread_local int enabled;
static _Thread_local uint64_t count;
void tidal_count_start(void) { count=0; enabled=1; }
uint64_t tidal_count_end(void) { enabled=0; return count; }
void *__real_swift_allocObject(void *, size_t, size_t);
void *__wrap_swift_allocObject(void *m, size_t size, size_t align) {
    if(enabled) count++; return __real_swift_allocObject(m,size,align);
}
void *__real_swift_slowAlloc(size_t, size_t);
void *__wrap_swift_slowAlloc(size_t size, size_t align) {
    if(enabled) count++; return __real_swift_slowAlloc(size,align);
}
static void *volatile sink;
void tidal_opaque_sink(void *p) { sink=p; }
