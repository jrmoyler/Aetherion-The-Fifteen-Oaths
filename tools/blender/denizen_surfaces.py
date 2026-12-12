"""Rest-space metre UVs for the shared denizen material library."""
import bpy


def prepare_finishes(mats):
    # Local coordinates stay fixed as the socket moves. Choose a projection
    # per polygon so even slivers on the ends of a sweep have texture area.
    # Blender converts V to the glTF convention, reversed again in the client.
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH' or obj.active_material not in mats:
            continue
        mesh = obj.data
        if mesh.uv_layers:
            continue
        mesh.update()
        uv = mesh.uv_layers.new(name='Metres', do_init=False)
        for face in mesh.polygons:
            axis = max(range(3), key=lambda i: abs(face.normal[i]))
            a, b = ((1, 2), (0, 2), (0, 1))[axis]
            for index in face.loop_indices:
                p = mesh.vertices[mesh.loops[index].vertex_index].co
                uv.data[index].uv = (p[a], p[b])
