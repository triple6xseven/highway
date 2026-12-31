"""Retain the complete Build45 regression; extend its actual Stage harness."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-presentation-rate'
s=(OLD/'verify-host.py').read_text().replace('008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983','4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a')
mark="audit=(OLD/'RelicAudit.swift.txt').read_text()"
assert s.count(mark)==1
s=s.replace(mark,"tail+=GARAGE_TAIL\n"+mark)
exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'garage_entry_host','GARAGE_TAIL':(HERE/'GarageTail.swift.txt').read_text()})
