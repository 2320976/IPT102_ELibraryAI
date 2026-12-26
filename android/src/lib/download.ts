import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Linking } from "react-native";

export async function saveEpub(url: string, name: string) {
  const root = FileSystem.cacheDirectory;
  if (!root) {
    await Linking.openURL(url);
    return;
  }
  const file = await FileSystem.downloadAsync(url, `${root}${name}.epub`);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: "application/epub+zip", dialogTitle: "Save EPUB" });
    return;
  }
  await Linking.openURL(file.uri);
}
