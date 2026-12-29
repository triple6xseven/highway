#!/usr/bin/env python3
"""Generate the native prototype's minimal dependency-free Xcode project.

Source discovery is restricted to the four native ownership directories.
Tests and asset exporters are never compiled into the app. IDs are stable
for a path, so rerunning is deterministic and reviewable.
"""
from pathlib import Path
import hashlib
import json
import struct
import sys
import zlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "HighwayNative.xcodeproj" / "project.pbxproj"
PRACTICE_OUT = ROOT / "HighwayNativePractice.xcodeproj" / "project.pbxproj"
PRACTICE_UI_OUT = ROOT / "HighwayNativePracticeUITest.xcodeproj" / "project.pbxproj"
PRACTICE_UI_SOURCE = "platform/stage/tests/ui/HighwayNativePracticeUITests.swift"
PRACTICE_UI_TARGET = "HighwayNativePracticeUITests"
NATIVE_ICON_CATALOG = "platform/assets/NativeAppIcon.xcassets"

# The three legacy Xcode targets have one activated network source. New
# protocol/transport experiments qualify in their own explicit graphs;
# adding a directory must not silently activate them in the replay app.
LEGACY_NETWORK_SOURCES = ("network/RelayProtocol.swift",)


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
    for rel in LEGACY_NETWORK_SOURCES:
        path = ROOT / rel
        if not path.is_file() or path.is_symlink() or path.parent.is_symlink():
            raise SystemExit("Required legacy network source missing or invalid: " + rel)
        result.append(rel)
    for owner in ("core", "renderer", "platform"):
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

def native_app_icon_path(root=ROOT):
    """Require a real opaque iOS AppIcon before regenerating or checking any target.

    This is a dependency-free admission check, not a substitute for Xcode's
    asset compiler and the device-package Info.plist/icon-file verification.
    """
    catalog = root / NATIVE_ICON_CATALOG
    icon_set = catalog / "AppIcon.appiconset"
    png_path = icon_set / "AppIcon.png"
    try:
        if json.loads((catalog / "Contents.json").read_text())["info"]["version"] != 1:
            raise ValueError("invalid asset catalog version")
        manifest = json.loads((icon_set / "Contents.json").read_text())
        expected = {"filename": "AppIcon.png", "idiom": "universal",
                    "platform": "ios", "size": "1024x1024"}
        if manifest["images"] != [expected] or manifest["info"]["version"] != 1:
            raise ValueError("expected a single iOS 1024x1024 AppIcon entry")
        if not 33 < png_path.stat().st_size <= 4 * 1024 * 1024:
            raise ValueError("invalid PNG file size")
        png = png_path.read_bytes()
        if png[:8] != b"\x89PNG\r\n\x1a\n" or png[8:16] != b"\0\0\0\rIHDR":
            raise ValueError("invalid PNG header")
        if struct.unpack(">IIBBBBB", png[16:29]) != (1024, 1024, 8, 2, 0, 0, 0):
            raise ValueError("expected non-interlaced opaque RGB8 1024x1024 PNG")
        offset, compressed, ended = 8, bytearray(), False
        while offset + 12 <= len(png):
            length, kind = struct.unpack_from(">I4s", png, offset)
            end = offset + 12 + length
            if end > len(png):
                raise ValueError("truncated PNG chunk")
            payload = png[offset + 8:end - 4]
            if zlib.crc32(kind + payload) != struct.unpack_from(">I", png, end - 4)[0]:
                raise ValueError("invalid PNG chunk CRC")
            if kind == b"tRNS":
                raise ValueError("transparent PNG color key")
            if kind == b"IDAT":
                compressed.extend(payload)
            if kind == b"IEND":
                ended = (length == 0 and end == len(png))
                break
            offset = end
        if not ended or not compressed:
            raise ValueError("missing complete PNG image data")
        row = 1 + 1024 * 3
        decoder = zlib.decompressobj()
        pixels = decoder.decompress(compressed, row * 1024 + 1)
        if (len(pixels) != row * 1024 or not decoder.eof or decoder.unused_data
                or decoder.unconsumed_tail or any(pixels[i] > 4 for i in range(0, len(pixels), row))):
            raise ValueError("invalid PNG pixel data")
    except (OSError, KeyError, TypeError, ValueError, struct.error, zlib.error) as error:
        raise SystemExit("Native app icon missing or invalid: " + str(error)) from error
    return NATIVE_ICON_CATALOG

def resource_paths(practice=False):
    required = ("core/Fixtures/Slice.json", "core/Fixtures/ZxcSlice.json",
                "renderer/assets/Kaido.json", "renderer/assets/ZxcMobile.json",
                "renderer/assets/materials/ZxcMobile.materials.json",
                "renderer/scenery/CanyonScenery.json", "renderer/scenery/CanyonScenery.bin")
    if practice:
        required += ("core/physics/math/V8-LICENSE.txt",
                     "renderer/scenery/full/CanyonFullScenery.json",
                     "renderer/scenery/full/CanyonFullScenery.bin")
    for path in required:
        if not (ROOT / path).is_file():
            raise SystemExit("Required reference resource missing: " + path)
    return list(required) + [native_app_icon_path()]

def render(practice=False, ui_tests=False):
    if ui_tests and not practice:
        raise SystemExit("UI tests require --restricted-practice")
    if ui_tests and not (ROOT / PRACTICE_UI_SOURCE).is_file():
        raise SystemExit("Missing actual UI test source: " + PRACTICE_UI_SOURCE)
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
               ".json": "text.json", ".bin": "file", ".plist": "text.plist.xml",
               ".xcassets": "folder.assetcatalog", ".txt": "text"}[ext]
        file_id = add("file:" + path, isa="PBXFileReference",
                      lastKnownFileType=typ, name=q(path), path=q(path), sourceTree=q("<group>"))
        file_ids.append(file_id)
        if path in sources + resources:
            build_id = add("build:" + path, isa="PBXBuildFile", fileRef=file_id)
            (source_ids if path in sources else resource_ids).append(build_id)

    product = add("app-product", isa="PBXFileReference", explicitFileType="wrapper.application",
                  includeInIndex="0", path=q("HighwayNative.app"), sourceTree=q("BUILT_PRODUCTS_DIR"))
    product_refs = [product]
    if ui_tests:
        ui_file = add("practice-ui-file", isa="PBXFileReference",
                      lastKnownFileType="sourcecode.swift", path=q(PRACTICE_UI_SOURCE), sourceTree=q("<group>"))
        file_ids.append(ui_file)
        ui_source = add("practice-ui-build", isa="PBXBuildFile", fileRef=ui_file)
        ui_product = add("practice-ui-product", isa="PBXFileReference", explicitFileType="wrapper.cfbundle",
                         includeInIndex="0", path=q(PRACTICE_UI_TARGET + ".xctest"), sourceTree=q("BUILT_PRODUCTS_DIR"))
        product_refs.append(ui_product)
    products = add("products-group", isa="PBXGroup", children=arr(product_refs), name=q("Products"), sourceTree=q("<group>"))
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
            ASSETCATALOG_COMPILER_APPICON_NAME=q("AppIcon"),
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
    targets = [target]
    attrs = {"LastUpgradeCheck":"1600"}
    if ui_tests:
        ui_phases = [
            add("practice-ui-sources", isa="PBXSourcesBuildPhase", buildActionMask="2147483647",
                files=arr([ui_source]), runOnlyForDeploymentPostprocessing="0"),
            add("practice-ui-frameworks", isa="PBXFrameworksBuildPhase", buildActionMask="2147483647",
                files=arr([]), runOnlyForDeploymentPostprocessing="0"),
            add("practice-ui-resources", isa="PBXResourcesBuildPhase", buildActionMask="2147483647",
                files=arr([]), runOnlyForDeploymentPostprocessing="0")
        ]
        ui_config = []
        for config in ("Debug", "Release"):
            settings = dict(
                PRODUCT_BUNDLE_IDENTIFIER=q("io.github.triple6xseven.highway.nativeprototype.UITests"),
                PRODUCT_NAME=q(PRACTICE_UI_TARGET), GENERATE_INFOPLIST_FILE="YES",
                TEST_TARGET_NAME=q("HighwayNative"), TARGETED_DEVICE_FAMILY=q("1"),
                CODE_SIGN_STYLE="Manual", CODE_SIGNING_REQUIRED="NO",
                SWIFT_VERSION="5.0", SWIFT_OPTIMIZATION_LEVEL=q("-Onone"),
                LD_RUNPATH_SEARCH_PATHS=q("$(inherited) @executable_path/Frameworks @loader_path/Frameworks"),
            )
            ui_config.append(add("practice-ui-config:" + config, isa="XCBuildConfiguration",
                                 buildSettings=mapping(settings), name=q(config)))
        ui_list = add("practice-ui-configs", isa="XCConfigurationList", buildConfigurations=arr(ui_config),
                      defaultConfigurationIsVisible="0", defaultConfigurationName="Debug")
        proxy = add("practice-ui-proxy", isa="PBXContainerItemProxy", containerPortal=ref("project"),
                    proxyType="1", remoteGlobalIDString=target, remoteInfo=q("HighwayNative"))
        dependency = add("practice-ui-dependency", isa="PBXTargetDependency", target=target, targetProxy=proxy)
        ui_target = add("practice-ui-target", isa="PBXNativeTarget", buildConfigurationList=ui_list,
                        buildPhases=arr(ui_phases), buildRules=arr([]), dependencies=arr([dependency]),
                        name=q(PRACTICE_UI_TARGET), productName=q(PRACTICE_UI_TARGET),
                        productReference=ui_product, productType=q("com.apple.product-type.bundle.ui-testing"))
        targets.append(ui_target)
        attrs["TargetAttributes"] = mapping({ui_target: mapping({"TestTargetID": target})})
    project = add("project", isa="PBXProject", attributes=mapping(attrs),
                  buildConfigurationList=root_list, compatibilityVersion=q("Xcode 14.0"),
                  developmentRegion="en", hasScannedForEncodings="0",
                  knownRegions=arr(["en", "Base"]), mainGroup=group, productRefGroup=products,
                  projectDirPath=q(""), projectRoot=q(""), targets=arr(targets))
    return "// !$*UTF8*$!\n{\n\tarchiveVersion = 1;\n\tclasses = {};\n\tobjectVersion = 56;\n\tobjects = {\n" + "\n".join(objects[k] for k in sorted(objects)) + "\n\t};\n\trootObject = " + project + ";\n}\n"

def practice_ui_scheme():
    project = "container:HighwayNativePracticeUITest.xcodeproj"
    app = f'<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{ref("app-target")}" BuildableName="HighwayNative.app" BlueprintName="HighwayNative" ReferencedContainer="{project}"/>'
    tests = f'<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{ref("practice-ui-target")}" BuildableName="{PRACTICE_UI_TARGET}.xctest" BlueprintName="{PRACTICE_UI_TARGET}" ReferencedContainer="{project}"/>'
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1600" version="1.7">
  <BuildAction parallelizeBuildables="NO" buildImplicitDependencies="YES">
    <BuildActionEntries>
      <BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="NO" buildForArchiving="NO" buildForAnalyzing="NO">{app}</BuildActionEntry>
      <BuildActionEntry buildForTesting="YES" buildForRunning="NO" buildForProfiling="NO" buildForArchiving="NO" buildForAnalyzing="NO">{tests}</BuildActionEntry>
    </BuildActionEntries>
  </BuildAction>
  <TestAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES">
    <MacroExpansion>{app}</MacroExpansion>
    <Testables><TestableReference skipped="NO" parallelizable="NO">{tests}</TestableReference></Testables>
  </TestAction>
  <LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioningEnabled="YES">
    <BuildableProductRunnable runnableDebuggingMode="0">{app}</BuildableProductRunnable>
  </LaunchAction>
</Scheme>
"""

if __name__ == "__main__":
    ui_tests = "--practice-ui-tests" in sys.argv
    practice = "--restricted-practice" in sys.argv or ui_tests
    out = PRACTICE_UI_OUT if ui_tests else (PRACTICE_OUT if practice else OUT)
    text = render(practice, ui_tests)
    scheme = out.parent / "xcshareddata" / "xcschemes" / "HighwayNativePracticeUITest.xcscheme"
    if "--check" in sys.argv:
        if not out.exists() or out.read_text() != text:
            raise SystemExit("Xcode project differs; run tools/generate_project.py with the same mode")
        if ui_tests and (not scheme.exists() or scheme.read_text() != practice_ui_scheme()):
            raise SystemExit("Practice UI test scheme differs")
    else:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text)
        if ui_tests:
            scheme.parent.mkdir(parents=True, exist_ok=True)
            scheme.write_text(practice_ui_scheme())
    print(f"{len(source_paths(practice))} native sources, {len(resource_paths(practice))} reference resources" + (" + 1 UI test source" if ui_tests else ""))
