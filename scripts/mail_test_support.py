"""Adapt synthetic Maildir fixtures to Windows without changing the VDS reader."""
import os
import socketserver
from pathlib import Path
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import patch


# Only the scanner is exercised on Windows. No socket is ever opened.
if os.name == "nt" and not hasattr(socketserver, "UnixStreamServer"):
    with patch.object(socketserver, "UnixStreamServer", object, create=True):
        import mail_bridge as mail
else:
    import mail_bridge as mail


def windows_fixture_flags(test, module, root):
    if os.name != "nt":
        return

    class FixtureOS:
        O_NOFOLLOW = 0
        O_NONBLOCK = 0

        def __getattr__(self, name):
            return getattr(os, name)

        @staticmethod
        @contextmanager
        def scandir(directory):
            # Windows DirEntry.stat can report zero for st_ino/st_dev.
            # Path.stat obtains the file identity checked against fstat.
            with os.scandir(directory) as entries:
                yield (SimpleNamespace(name=e.name, path=e.path, stat=Path(e.path).stat)
                       for e in entries)

        @staticmethod
        def open(path, flags):
            path = Path(path)
            if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
                raise OSError("Outside temporary Maildir")
            return os.open(path, flags | os.O_BINARY)

    override = patch.object(module, "os", FixtureOS())
    override.start()
    test.addCleanup(override.stop)
