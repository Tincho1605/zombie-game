using UnrealBuildTool;

public class HordaUE : ModuleRules
{
	public HordaUE(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		bUseUnity = false; // cada archivo se compila por separado: los errores señalan el sitio exacto
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "SlateCore" });
	}
}
