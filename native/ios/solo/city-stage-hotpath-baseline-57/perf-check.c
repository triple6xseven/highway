#define _GNU_SOURCE
#include <linux/perf_event.h>
#include <sys/syscall.h>
#include <unistd.h>
#include <stdio.h>
#include <errno.h>
#include <string.h>
int main(void){struct perf_event_attr a={0};a.type=PERF_TYPE_SOFTWARE;a.size=sizeof(a);a.config=PERF_COUNT_SW_CPU_CLOCK;a.sample_period=100000;a.exclude_kernel=1;a.exclude_hv=1;a.disabled=1;int fd=syscall(SYS_perf_event_open,&a,0,-1,-1,0);if(fd<0){printf("own-user-perf unavailable: %s\n",strerror(errno));return 1;}close(fd);puts("own-user-perf available");return 0;}
