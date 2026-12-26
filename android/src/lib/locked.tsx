import type { useRouter } from "expo-router";
import { Download, Heart, LibraryBig, Lock } from "lucide-react-native";
import { Alert, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { Button, Empty, Text } from "@/lib/ui";

type Router = ReturnType<typeof useRouter>;

const perks = [
  { icon: Heart, text: "Favorites saved to your account" },
  { icon: Download, text: "10 downloads instead of 5" },
  { icon: LibraryBig, text: "The same library on the website and in the app" },
];

/** A screen a guest can open but not use: what it is for, why an account unlocks it, and the two ways in. */
export function LockedPanel({ router, title, text }: { router: Router; title: string; text: string }) {
  const t = useTheme();
  return (
    <Empty icon={Lock} title={title} text={text}>
      <View style={{ gap: 10, alignSelf: "stretch" }}>
        {perks.map(({ icon: Icon, text: perk }) => (
          <View key={perk} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon size={16} color={t.accent} />
            <Text style={{ fontSize: 14, flex: 1 }}>{perk}</Text>
          </View>
        ))}
        <View style={{ gap: 8, marginTop: 8 }}>
          <Button onPress={() => router.push("/register")}>Create a free account</Button>
          <Button variant="quiet" onPress={() => router.push("/login")}>Sign in</Button>
        </View>
      </View>
    </Empty>
  );
}

/** The same ask as a native dialog, for a locked button inside a screen the guest is already using. */
export function askForAccount(router: Router, title: string, text: string) {
  Alert.alert(title, text, [
    { text: "Not now", style: "cancel" },
    { text: "Sign in", onPress: () => router.push("/login") },
    { text: "Create account", onPress: () => router.push("/register") },
  ]);
}
