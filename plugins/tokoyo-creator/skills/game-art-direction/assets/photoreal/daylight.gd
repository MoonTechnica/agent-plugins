extends Node3D
## Edit the full shadow distance on the Sun in daylight.tscn to fit the play space.
## Keep the sun and sky when the shadow pass is disabled. Only the starter scales the viewport.

## Verify the shadowed pass on the target iOS browser before enabling it.
@export var allow_web_ios_shadows := false
## Optional plane prepared by bake_shadow.gd. It must not cast or receive another shadow.
@export var baked_shadow: MeshInstance3D
## Compatibility shades a shadowed sun in a separate pass. Match the same sunlit surface.
@export var unshadowed_energy_scale := 1.5
@export var unshadowed_exposure_scale := 1.25

@onready var _sun: DirectionalLight3D = $Sun
@onready var _environment: Environment = $WorldEnvironment.environment
@onready var _full_distance := _sun.directional_shadow_max_distance
@onready var _energy := _sun.light_energy
@onready var _exposure := _environment.tonemap_exposure
@onready var _can_cast := _sun.shadow_enabled and (allow_web_ios_shadows or not OS.has_feature("web_ios"))

func _ready() -> void:
	if baked_shadow:
		baked_shadow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		baked_shadow.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	TokoyoQuality.changed.connect(_apply_quality)
	_apply_quality(TokoyoQuality.settings())

func _apply_quality(settings: Dictionary) -> void:
	_sun.shadow_enabled = _can_cast and settings.shadows
	if baked_shadow:
		baked_shadow.visible = not _sun.shadow_enabled
	_sun.directional_shadow_max_distance = _full_distance * settings.distance
	_sun.light_energy = _energy if _sun.shadow_enabled else _energy * unshadowed_energy_scale
	_environment.tonemap_exposure = _exposure if _sun.shadow_enabled else _exposure * unshadowed_exposure_scale
