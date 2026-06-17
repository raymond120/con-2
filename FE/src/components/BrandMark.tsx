import { StyleSheet, View, ViewStyle } from "react-native";
import { Image } from "expo-image";

const brandLogo = require("../../assets/brand-logo-transparent.png");

type BrandMarkProps = {
  size?: number;
  dark?: boolean;
  style?: ViewStyle;
};

export function BrandMark({ size = 54, style }: BrandMarkProps) {
  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
        },
        style,
      ]}
    >
      <Image source={brandLogo} style={styles.logo} contentFit="contain" transition={120} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
});
