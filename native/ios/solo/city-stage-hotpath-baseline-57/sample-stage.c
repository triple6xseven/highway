#define _GNU_SOURCE
#include <linux/perf_event.h>
#include <asm/perf_regs.h>
#include <sys/syscall.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <sys/epoll.h>
#include <sys/types.h>
#include <signal.h>
#include <poll.h>
#include <fcntl.h>
#include <unistd.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <errno.h>
#include <string.h>
// Read-only profiling of a launched, user-owned scratch witness process.
// This collects user-space IP/time and real sampled stack bytes via the
// kernel perf event API, no binary edits, no external process access.
static int wr(int fd,const void *p,size_t n){const char*c=p;while(n){ssize_t a=write(fd,c,n);if(a<0&&errno==EINTR)continue;if(a<=0)return -1;c+=a;n-=a;}return 0;}
int main(int argc,char**argv){
 if(argc<4){fprintf(stderr,"sample-stage TRACE PERIOD_NS EXECUTABLE [ARGS]\n");return 2;}
 unsigned long period=strtoul(argv[2],0,10);if(period<20000||period>500000)return 2;
 int out=open(argv[1],O_WRONLY|O_CREAT|O_EXCL|O_CLOEXEC,0600);if(out<0){perror("trace open");return 2;}
 pid_t child=fork();if(child==0){raise(SIGSTOP);execv(argv[3],argv+3);_exit(127);}if(child<0){perror("fork");return 2;}
 int status;if(waitpid(child,&status,WUNTRACED)!=child||!WIFSTOPPED(status)){fprintf(stderr,"child did not stop\n");return 2;}
 struct perf_event_attr a={0};a.type=PERF_TYPE_SOFTWARE;a.size=sizeof(a);a.config=PERF_COUNT_SW_CPU_CLOCK;a.sample_period=period;a.disabled=1;a.enable_on_exec=1;a.exclude_kernel=1;a.exclude_hv=1;a.exclude_guest=1;a.mmap=1;a.mmap2=1;a.comm=1;a.task=1;a.wakeup_events=64;
 a.sample_type=PERF_SAMPLE_IP|PERF_SAMPLE_TID|PERF_SAMPLE_TIME|PERF_SAMPLE_CALLCHAIN|PERF_SAMPLE_PERIOD|PERF_SAMPLE_REGS_USER|PERF_SAMPLE_STACK_USER;
 a.exclude_callchain_kernel=1;a.sample_regs_user=(1ULL<<PERF_REG_X86_SP)|(1ULL<<PERF_REG_X86_BP)|(1ULL<<PERF_REG_X86_IP);a.sample_stack_user=1024;
 int fd=syscall(SYS_perf_event_open,&a,child,-1,-1,0);if(fd<0){perror("own child perf event");kill(child,SIGKILL);waitpid(child,0,0);return 2;}
 size_t page=sysconf(_SC_PAGESIZE),sz=128*page;void*p=mmap(0,sz+page,PROT_READ|PROT_WRITE,MAP_SHARED,fd,0);if(p==MAP_FAILED){perror("perf mmap");kill(child,SIGKILL);waitpid(child,0,0);return 2;}
 struct perf_event_mmap_page *meta=p;uint8_t*data=(uint8_t*)p+meta->data_offset;size_t len=meta->data_size;uint64_t tail=0;uint64_t totals[4]={period,child,a.sample_type,a.sample_regs_user};if(wr(out,totals,sizeof(totals)))return 2;
 kill(child,SIGCONT);int done=0;uint64_t bytes=0;
 while(1){uint64_t head=__atomic_load_n(&meta->data_head,__ATOMIC_ACQUIRE);if(head-tail>len){fprintf(stderr,"trace ring overrun\n");kill(child,SIGKILL);waitpid(child,0,0);return 3;}
  while(tail<head){size_t off=tail&(len-1),n=head-tail;if(n>len-off)n=len-off;if(wr(out,data+off,n)){perror("trace write");return 3;}tail+=n;bytes+=n;}
  __atomic_store_n(&meta->data_tail,tail,__ATOMIC_RELEASE);if(done&&head==meta->data_head)break;
  if(!done){pid_t r=waitpid(child,&status,WNOHANG);if(r==child){done=1;continue;}if(r<0){perror("waitpid");break;}}
  struct pollfd poller={fd,POLLIN,0};poll(&poller,1,25);
 }
 close(out);munmap(p,sz+page);close(fd);fprintf(stderr,"PROFILE_BYTES=%llu period_ns=%lu child_status=%d\n",(unsigned long long)bytes,period,status);return WIFEXITED(status)?WEXITSTATUS(status):3;
}
