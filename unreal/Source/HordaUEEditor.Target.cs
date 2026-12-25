using UnrealBuildTool;

public class HordaUEEditorTarget : TargetRules
{
	public HordaUEEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("HordaUE");
	}
}
