#!/usr/bin/env python3
"""Generate the native prototype's minimal dependency-free Xcode project.

Source discovery is restricted to the four native ownership directories.
Tests and asset exporters are never compiled into the app. IDs are stable
for a path, so rerunning is deterministic and reviewable.
"""
from pathlib import Path
import hashlib
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "HighwayNative.xcodeproj" / "project.pbxproj"
PRACTICE_OUT = ROOT / "HighwayNativePractice.xcodeproj" / "project.pbxproj"

def ident(label):
    return hashlib.sha256(label.encode("utf-8")).hexdigest()[:24].upper()

def q(value):
    return json.dumps(str(value), ensure_ascii=True)

def ref(label):
    return ident(label)

def source_paths(practice=False):
    result = []
    # Only these source families are activated in the isolated practice
    # target. The original replay discovery/exclusions stay unchanged.
    practice_roots = (("core", "physics"), ("platform", "input"), ("platform", "stage"),
                      ("renderer", "live"), ("renderer", "scenery", "full"))
    for owner in ("core", "renderer", "network", "platform"):
        for path in (ROOT / owner).rglob("*"):
            rel = path.relative_to(ROOT)
            experimental = any(rel.parts[:len(prefix)] == prefix for prefix in practice_roots)
            if experimental:
                if practice and path.is_file() and path.suffix in (".swift", ".metal") and not any(
                    part.lower() in ("tests", "fixtures", "assets", "tools") for part in rel.parts
                ):
                    result.append(rel.as_posix())
                continue
            if rel.parts[:2] == ("core", "tuning"):
                continue
            if path.is_file() and path.suffix in (".swift", ".metal") and not any(
                p.lower() in ("tests", "fixtures", "assets", "tools", "physics") for p in rel.parts
            ):
                result.append(rel.as_posix())
    return sorted(result)

def resource_paths(practice=False):
    required = ("core/Fixtures/Slice.json", "core/Fixtures/ZxcSlice.json",
                "renderer/assets/Kaido.json", "renderer/assets/ZxcMobile.json",
                "renderer/assets/materials/ZxcMobile.materials.json",
                "renderer/scenery/CanyonScenery.json", "renderer/scenery/CanyonScenery.bin")
    if practice:
        required += ("renderer/scenery/full/CanyonFullScenery.json",
                     "renderer/scenery/full/CanyonFullScenery.bin")
    for path in required:
        if not (ROOT / path).is_file():
            raise SystemExit("Required reference resource missing: " + path)
    return list(required)

def render(practice=False):
    sources, resources = source_paths(practice), resource_paths(practice)
    if not any(path.endswith("HighwayNativeApp.swift") for path in sources):
        raise SystemExit("Missing native app entry point")
    if not any(path.endswith(".metal") for path in sources):
        raise SystemExit("Missing Metal shader")
    objects = {}

    def add(label, **fields):
        key = ref(label)
        lines = [f"\t\t{key} = {{"]
        for k, v in fields.items():
            lines.append(f"\t\t\t{k} = {v};")
        lines.append("\t\t};")
        if key in objects:
            raise SystemExit("PBX ID collision")
        objects[key] = "\n".join(lines)
        return key

    def arr(items):
        return "(" + ", ".join(items) + ("," if items else "") + ")"

    def mapping(fields):
        return "{ " + " ".join(f"{k} = {v};" for k, v in fields.items()) + " }"

    file_ids, source_ids, resource_ids = [], [], []
    for path in sources + resources + ["platform/Info.plist"]:
        ext = Path(path).suffix
        typ = {".swift": "sourcecode.swift", ".metal": "sourcecode.metal",
               ".json": "text.json", ".bin": "file", ".plist": "text.plist.xml"}[ext]
        file_id = add("file:" + path, isa="PBXFileReference",
                      lastKnownFileType=typ, name=q(path), path=q(path), sourceTree=q("<group>"))
        file_ids.append(file_id)
        if path in sources + resources:
            build_id = add("build:" + path, isa="PBXBuildFile", fileRef=file_id)
            (source_ids if path in sources else resource_ids).append(build_id)

    product = add("app-product", isa="PBXFileReference", explicitFileType="wrapper.application",
                  includeInIndex="0", path=q("HighwayNative.app"), sourceTree=q("BUILT_PRODUCTS_DIR"))
    products = add("products-group", isa="PBXGroup", children=arr([product]), name=q("Products"), sourceTree=q("<group>"))
    group = add("root-group", isa="PBXGroup", children=arr(file_ids + [products]), sourceTree=q("<group>"))
    phases = [
        add("sources-phase", isa="PBXSourcesBuildPhase", buildActionMask="2147483647",
            files=arr(source_ids), runOnlyForDeploymentPostprocessing="0"),
        add("frameworks-phase", isa="PBXFrameworksBuildPhase", buildActionMask="2147483647",
            files=arr([]), runOnlyForDeploymentPostprocessing="0"),
        add("resources-phase", isa="PBXResourcesBuildPhase", buildActionMask="2147483647",
            files=arr(resource_ids), runOnlyForDeploymentPostprocessing="0"),
    ]
    root_configs, target_configs = [], []
    for config in ("Debug", "Release"):
        common = dict(
            SDKROOT="iphoneos", IPHONEOS_DEPLOYMENT_TARGET="16.0",
            SUPPORTED_PLATFORMS=q("iphoneos iphonesimulator"), CLANG_ENABLE_MODULES="YES",
            SWIFT_VERSION="5.0", SWIFT_STRICT_CONCURRENCY="minimal",
            SWIFT_OPTIMIZATION_LEVEL=q("-Onone" if config == "Debug" else "-O"),
            DEBUG_INFORMATION_FORMAT=q("dwarf" if config == "Debug" else "dwarf-with-dsym"),
        )
        root_configs.append(add("root-config:" + config, isa="XCBuildConfiguration",
                                buildSettings=mapping(common), name=q(config)))
        target = dict(
            PRODUCT_BUNDLE_IDENTIFIER=q("io.github.triple6xseven.highway.nativeprototype"),
            PRODUCT_NAME=q("HighwayNative"), INFOPLIST_FILE=q("platform/Info.plist"),
            GENERATE_INFOPLIST_FILE="NO", TARGETED_DEVICE_FAMILY=q("1"),
            MARKETING_VERSION="0.1.0", CURRENT_PROJECT_VERSION="1",
            CODE_SIGN_STYLE="Manual", CODE_SIGNING_REQUIRED="NO",
            LD_RUNPATH_SEARCH_PATHS=q("$(inherited) @executable_path/Frameworks"),
        )
        if practice:
            target["SWIFT_ACTIVE_COMPILATION_CONDITIONS"] = q("$(inherited) HIGHWAY_RESTRICTED_PRACTICE")
        target_configs.append(add("target-config:" + config, isa="XCBuildConfiguration",
                                  buildSettings=mapping(target), name=q(config)))

    target_list = add("target-configs", isa="XCConfigurationList", buildConfigurations=arr(target_configs),
                      defaultConfigurationIsVisible="0", defaultConfigurationName="Release")
    root_list = add("root-configs", isa="XCConfigurationList", buildConfigurations=arr(root_configs),
                    defaultConfigurationIsVisible="0", defaultConfigurationName="Release")
    target = add("app-target", isa="PBXNativeTarget", buildConfigurationList=target_list,
                 buildPhases=arr(phases), buildRules=arr([]), dependencies=arr([]),
                 name=q("HighwayNative"), productName=q("HighwayNative"), productReference=product,
                 productType=q("com.apple.product-type.application"))
    project = add("project", isa="PBXProject", attributes=mapping({"LastUpgradeCheck":"1600"}),
                  buildConfigurationList=root_list, compatibilityVersion=q("Xcode 14.0"),
                  developmentRegion="en", hasScannedForEncodings="0",
                  knownRegions=arr(["en", "Base"]), mainGroup=group, productRefGroup=products,
                  projectDirPath=q(""), projectRoot=q(""), targets=arr([target]))
    return "// !$*UTF8*$!\n{\n\tarchiveVersion = 1;\n\tclasses = {};\n\tobjectVersion = 56;\n\tobjects = {\n" + "\n".join(objects[k] for k in sorted(objects)) + "\n\t};\n\trootObject = " + project + ";\n}\n"

if __name__ == "__main__":
    practice = "--restricted-practice" in sys.argv
    out = PRACTICE_OUT if practice else OUT
    text = render(practice)
    if "--check" in sys.argv:
        if not out.exists() or out.read_text() != text:
            raise SystemExit("Xcode project differs; run tools/generate_project.py with the same mode")
    else:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text)
    print(f"{len(source_paths(practice))} native sources, {len(resource_paths(practice))} reference resources")
