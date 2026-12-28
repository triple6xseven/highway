#!/usr/bin/env python3
"""Original generated package: exact path/size/hash controls, no new data."""
import importlib.util
from pathlib import Path
import shutil
import sys
import tempfile
from unittest.mock import patch

package = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("prepare_advanced_city_assets",package/"prepare_advanced_city_assets.py")
owner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(owner)
source = Path(sys.argv[1]).resolve()
legacy = owner.ROOT / owner.MANIFEST["legacyVisualWorld"]["source"]
assert owner.verify(source)==194584
owner.verify_producer_sources()
count = 0

def reject(label, action, witness):
    global count
    try:
        action()
    except (ValueError, FileNotFoundError) as error:
        assert witness in str(error), (label,str(error))
    else:
        raise AssertionError("accepted "+label)
    count+=1
    print("CITY_ADVANCED_PACKAGE_NEGATIVE_PASS",label)

def mutate(label, change, witness):
    with tempfile.TemporaryDirectory(prefix="advanced-package-negative-") as tmp:
        root=Path(tmp)/owner.ROOT_NAME
        shutil.copytree(source,root)
        change(root)
        reject(label,lambda:owner.verify(root),witness)

def flip(path):
    data=bytearray(path.read_bytes());data[len(data)//2]^=0x40;path.write_bytes(data)

mutate("same-length physical archive mutation",lambda p:flip(p/"terrain-west.json"),"resource SHA mismatch")
mutate("same-length traffic registry mutation",lambda p:flip(p/"traffic-registry.json"),"resource SHA mismatch")
mutate("missing physical file",lambda p:(p/"terrain-west.json").unlink(),"path layout")
mutate("unexpected hidden file",lambda p:(p/".unexpected").touch(),"path layout")
mutate("unexpected tape directory",lambda p:(p/"test-tapes").mkdir(),"path layout")
mutate("legacy visual archive substituted",lambda p:shutil.copyfile(legacy,p/"terrain-west.json"),"wrong resource size")
mutate("registry truncated",lambda p:(p/"traffic-registry.json").write_bytes(b""),"wrong resource size")
def linked(root):
    path=root/"traffic-registry.json";path.unlink()
    path.symlink_to(source/"traffic-registry.json")
mutate("symlink to authentic registry",linked,"nonregular resource")
with tempfile.TemporaryDirectory(prefix="advanced-package-root-") as tmp:
    root=Path(tmp)/owner.ROOT_NAME;root.symlink_to(source,target_is_directory=True)
    reject("symlink root",lambda:owner.verify(root),"wrong advanced resource root")
    reject("wrong root name",lambda:owner.verify(Path(tmp)),"wrong advanced resource root")
    reject("existing destination",lambda:owner.prepare(source),"destination must be a new")
    # These only exercise preparation admission, not genuine Apple runtime or
    # a replacement JS producer. Existing canonical generation already passed.
    fresh=Path(tmp)/"new"/owner.ROOT_NAME;fresh.parent.mkdir()
    with patch.object(owner.platform,"system",return_value="Darwin"):
        reject("noncanonical producer OS",lambda:owner.prepare(fresh),"Linux x86_64 producer")
    with patch.object(owner.subprocess,"check_output",return_value="v24.24.0 darwin arm64 wrong"):
        reject("noncanonical Node/V8",lambda:owner.prepare(fresh),"exact canonical Node/V8")
    with patch.object(owner.subprocess,"check_output",return_value="wrong source tree"):
        reject("wrong pinned Git tree",owner.verify_producer_sources,"original City source tree mismatch")
    assert not fresh.exists()
assert count==14 and owner.verify(source)==194584
print("CITY_ADVANCED_PACKAGE_CONTROLS_PASS negative=14; original package unchanged")
