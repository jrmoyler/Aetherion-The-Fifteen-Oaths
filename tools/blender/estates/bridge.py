"""A local stdio MCP connection for Blender. Only project-owned Blender scripts can run."""
from pathlib import Path
import asyncio
import os
import sys
from typing import Literal
from mcp.server.fastmcp import FastMCP
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

HERE = Path(__file__).resolve().parent
mcp = FastMCP("Aetherion Blender")


async def _blender(script, *args):
    process = await asyncio.create_subprocess_exec(
        os.environ.get('BLENDER', 'blender'), '-b', '--factory-startup', '-t', '7', '--python-exit-code', '1',
        '-P', str(script), '--', *args, cwd=HERE,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    data, _ = await process.communicate()
    if process.returncode:
        raise RuntimeError(data.decode(errors='replace')[-1800:])
    return data.decode(errors='replace')[-450:]


@mcp.tool()
async def build_estate(place: Literal["maple", "sun"], mode: Literal["game", "proof", "final"] = "game") -> str:
    """Build a game asset or render a proof or final camera frame with Cycles."""
    return await _blender(HERE / "build.py", place, mode)


@mcp.tool()
async def bake_hero_surfaces() -> str:
    """Bake the packed material masks for the thirty shipped hero rigs."""
    return await _blender(HERE.parent / "heroes" / "bake_surfaces.py")


@mcp.tool()
async def bake_herds() -> str:
    """Sculpt the original pasture, tundra and plains herds for the Three.js renderer."""
    return await _blender(HERE.parent / "herds" / "bake.py")


async def client(place, mode=None):
    params = StdioServerParameters(command=sys.executable, args=[str(__file__)], env={'BLENDER': os.environ.get('BLENDER', 'blender')})
    async with stdio_client(params) as streams, ClientSession(*streams) as session:
        print((await session.initialize()).serverInfo, flush=True)
        if place == "herds" and mode is None:
            result = await session.call_tool("bake_herds", {})
        elif place == "heroes" and mode is None:
            result = await session.call_tool("bake_hero_surfaces", {})
        else:
            result = await session.call_tool("build_estate", {"place": place, "mode": mode})
        print(result.content[0].text)
    if result.isError:
        raise SystemExit(1)


if __name__ == "__main__":
    if len(sys.argv) == 1:
        mcp.run(transport='stdio')
    else:
        asyncio.run(client(*sys.argv[1:]))
