"""测试样本生成器：用 Python 标准库 zipfile 产出各种边界形态的压缩包。

实现方法：zipfile 是独立于 Node 生态的第三方实现，产出的包结构与 AdmZip / yazl 不同，
用来交叉验证 zipArchive.js 的读取兼容性。由 10.zipArchive.test.js 在 python 可用时调用；
路径列表输出到 stdout（每行一个文件名）。
"""

import os
import sys
import zipfile

out = sys.argv[1]


def path(name):
    return os.path.join(out, name)


# 1) 仅 store（不压缩）：manifest + 二进制 + 空文件 + 中文文件名（UTF-8 标志位）
with zipfile.ZipFile(path("stored.zip"), "w", compression=zipfile.ZIP_STORED) as z:
    z.writestr("manifest.json", '{"name":"Stored","version_number":"1.0.0"}')
    z.writestr("BepInEx/plugins/Stored/Stored.dll", b"MZ" + bytes(range(256)) * 64)
    z.writestr("empty.txt", b"")
    z.writestr("中文目录/配置.cfg", "enabled = true\n")

# 2) 流式写入：开始写本地头时大小未知，使用数据描述符（general purpose flag bit 3）
with zipfile.ZipFile(path("descriptor.zip"), "w", compression=zipfile.ZIP_DEFLATED) as z:
    with z.open("plugins/Big/Big.bundle", "w") as f:
        f.write(bytes(range(256)) * 4096)
    with z.open("README.md", "w") as f:
        f.write(b"hello\n")

# 3) 强制 zip64 格式的条目
with zipfile.ZipFile(path("zip64.zip"), "w", compression=zipfile.ZIP_DEFLATED, allowZip64=True) as z:
    with z.open("plugins/Z64/Z64.dll", "w", force_zip64=True) as f:
        f.write(b"zip64-entry")
    z.writestr("manifest.json", "{}")

# 4) GBK 文件名且不置 UTF-8 标志位（中文 Windows 上的压缩软件常见写法）
def gbk_encode(self):
    try:
        return self.filename.encode("ascii"), self.flag_bits & ~0x800
    except UnicodeEncodeError:
        return self.filename.encode("gbk"), self.flag_bits & ~0x800


zipfile.ZipInfo._encodeFilenameFlags = gbk_encode
with zipfile.ZipFile(path("gbk-names.zip"), "w", compression=zipfile.ZIP_DEFLATED) as z:
    z.writestr("插件/配置文件.cfg", "enabled = true\n")
    z.writestr("BepInEx/plugins/中文插件/中文插件.dll", b"MZ-gbk-name")


# 5) Unix 风格：符号链接条目、显式目录条目
def restore_encode(self):
    try:
        return self.filename.encode("ascii"), self.flag_bits
    except UnicodeEncodeError:
        return self.filename.encode("utf-8"), self.flag_bits | 0x800


zipfile.ZipInfo._encodeFilenameFlags = restore_encode
with zipfile.ZipFile(path("unix.zip"), "w", compression=zipfile.ZIP_DEFLATED) as z:
    link = zipfile.ZipInfo("link.dll")
    link.external_attr = 0o120777 << 16
    link.create_system = 3
    z.writestr(link, "target.dll")
    folder = zipfile.ZipInfo("emptydir/")
    folder.external_attr = (0o40755 << 16) | 0x10
    folder.create_system = 3
    z.writestr(folder, b"")
    z.writestr("real.txt", "real")

for name in sorted(os.listdir(out)):
    print(name)
