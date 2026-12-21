extends SceneTree
## Offline only. Project one static, opaque set onto its local XZ floor at y = 0.
## -- res://set.tscn Daylight/Sun Props 2.0 res://art/cast.res

const SIZE := 512
const SAMPLES := SIZE * 2

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 5 or not args[3].is_valid_float() or args[3].to_float() <= 0.0:
		_fail("Expected scene, sun path, props path, floor width in metres, new .res.")
		return
	var output := args[4]
	if (not output.begins_with("res://") or output != output.simplify_path() or output.contains("\\")
			or not output.ends_with(".res") or FileAccess.file_exists(output)):
		_fail("Use a new res://…res path: " + output)
		return
	var scene := load(args[0]) as PackedScene
	if not scene:
		_fail("Cannot load " + args[0])
		return
	var stage := scene.instantiate()
	var sun := stage.get_node_or_null(args[1]) as DirectionalLight3D
	var props := stage.get_node_or_null(args[2]) as Node3D
	if not sun or not props:
		stage.free()
		_fail("Supply paths relative to the scene root for a DirectionalLight3D and a Node3D.")
		return
	var ray := -_relative(sun, stage).basis.z.normalized()
	if ray.y >= -0.01:
		stage.free()
		_fail("The sun must point down towards the floor.")
		return
	var width := args[3].to_float()
	var image := Image.create_empty(SAMPLES, SAMPLES, false, Image.FORMAT_RGBA8)
	_draw(props, _relative(props, stage), ray / ray.y, width, image)
	stage.free()
	if image.is_invisible():
		_fail("No visible casters on this floor.")
		return
	image.resize(SIZE, SIZE, Image.INTERPOLATE_BILINEAR)
	if image.generate_mipmaps() != OK:
		_fail("Could not generate mipmaps.")
		return
	var shade := StandardMaterial3D.new()
	shade.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	shade.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	shade.albedo_color.a = 0.67
	shade.albedo_texture = ImageTexture.create_from_image(image)
	shade.texture_repeat = false
	var plane := PlaneMesh.new()
	plane.size = Vector2.ONE * width
	plane.material = shade
	var result := ResourceSaver.save(plane, output, ResourceSaver.FLAG_COMPRESS)
	if result != OK:
		_fail("Cannot save %s: %s" % [output, error_string(result)])
		return
	print("bake_shadow.gd: saved ", output)
	quit()

func _fail(message: String) -> void:
	printerr("bake_shadow.gd: ", message)
	quit(1)

# Do not run the game's _ready or simulation during a bake.
func _relative(node: Node3D, stage: Node) -> Transform3D:
	var relative := Transform3D.IDENTITY
	while node and node != stage:
		relative = node.transform * relative
		node = node.get_parent_node_3d()
	return relative

func _draw(node: Node3D, pose: Transform3D, slope: Vector3, width: float, image: Image) -> void:
	if not node.visible:
		return
	if (node is MeshInstance3D and node.mesh
			and node.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF):
		var faces: PackedVector3Array = pose * node.mesh.get_faces()
		for i in range(0, faces.size(), 3):
			if maxf(faces[i].y, maxf(faces[i + 1].y, faces[i + 2].y)) <= 0.0:
				continue
			var triangle: Array[Vector2] = []
			for k in range(i, i + 3):
				var point := faces[k] - slope * maxf(0.0, faces[k].y)
				triangle.append((Vector2(point.x, point.z) / width + Vector2(0.5, 0.5)) * SAMPLES)
			triangle.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.y < b.y)
			_fill(image, triangle[0], triangle[1], triangle[2])
	for child in node.get_children():
		if child is Node3D:
			_draw(child, pose * child.transform, slope, width, image)

# Scan between the long edge and one short edge. Overlapping silhouettes never darken each other.
func _fill(image: Image, a: Vector2, b: Vector2, c: Vector2) -> void:
	for row in range(maxi(0, ceili(a.y - 0.5)), mini(SAMPLES, ceili(c.y - 0.5))):
		var y := row + 0.5
		var left := remap(y, a.y, c.y, a.x, c.x)
		var right := remap(y, a.y, b.y, a.x, b.x) if y < b.y else remap(y, b.y, c.y, b.x, c.x)
		var start := maxi(0, ceili(minf(left, right) - 0.5))
		var end := mini(SAMPLES, ceili(maxf(left, right) - 0.5))
		if end > start:
			image.fill_rect(Rect2i(start, row, end - start, 1), Color.BLACK)
