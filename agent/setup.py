from cx_Freeze import setup, Executable

setup(
    name="dudu-agent",
    version="0.1.0",
    executables=[Executable("pack_test.py", target_name="dudu-agent")],
)
