import { useCallback, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Icons from '../assets';
import { spacing, radius, getCategoryColor } from '../assets/theme';
import { getAllCategories, addCategory } from '../src/db/queries';
import { useTheme } from '../src/context/ThemeContext';
import { makeCommonStyles } from '../src/styles/common';

const PRESET_COLORS = ['#42A5F5', '#FF7043', '#66BB6A', '#EC407A', '#7E57C2', '#78909C'];
const PRESET_ICONS = ['Food', 'Transport', 'Grocery', 'Clothes', 'Phone', 'Shopping', 'Wallet', 'Others'];

export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, isDark, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [icon, setIcon] = useState(PRESET_ICONS[0]);

  const load = useCallback(() => {
    getAllCategories(db).then(setItems);
  }, [db]);

  useFocusEffect(load);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await addCategory(db, { name: trimmed, color, icon });
    setName('');
    setOpen(false);
    load();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={13} accessibilityRole="button" accessibilityLabel="Back">
            <Icons.BackArrow fill={colors.charcoal} width={22} height={22} />
          </Pressable>
          <Text style={styles.title}>Categories</Text>
          <Pressable onPress={() => setOpen(true)} hitSlop={13} accessibilityRole="button" accessibilityLabel="Add category">
            <Icons.Plus fill={colors.charcoal} width={22} height={22} />
          </Pressable>
        </View>
        <View style={styles.card}>
          {items.map((c, idx) => {
            const Icon = Icons[c.icon] || Icons.Others;
            const iconColor = getCategoryColor(c.color, isDark) || colors.charcoal;
            return (
              <View key={c.id} style={[styles.row, idx > 0 && styles.rowBorder, c.parent_id && styles.subRow]}>
                <View style={[styles.badge, { backgroundColor: `${iconColor}${isDark ? '29' : '20'}` }]}>
                  <Icon fill={iconColor} width={20} height={20} />
                </View>
                <Text style={styles.name}>{c.name}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Category</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Category name"
              placeholderTextColor={colors.textSecondary}
              autoFocus
            />
            <Text style={styles.label}>Color</Text>
            <View style={styles.colorRow}>
              {PRESET_COLORS.map((c) => {
                const display = getCategoryColor(c, isDark);
                return (
                  <Pressable
                    key={c}
                    onPress={() => setColor(c)}
                    style={[styles.colorDot, { backgroundColor: display }, color === c && { borderWidth: 3, borderColor: colors.textPrimary }]}
                  />
                );
              })}
            </View>
            <Text style={styles.label}>Icon</Text>
            <View style={styles.iconGrid}>
              {PRESET_ICONS.map((ic) => {
                const Icon = Icons[ic] || Icons.Others;
                const active = icon === ic;
                return (
                  <Pressable
                    key={ic}
                    onPress={() => setIcon(ic)}
                    style={[styles.iconTile, active && { borderColor: colors.tabActive, borderWidth: 2 }]}
                  >
                    <Icon fill={colors.textPrimary} width={20} height={20} />
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setOpen(false)}>
                <Text style={styles.name}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: colors.tabActive }, !name.trim() && { opacity: 0.45 }]}
                disabled={!name.trim()}
                onPress={save}
              >
                <Text style={[styles.saveText, { color: isDark ? '#0F1318' : '#FFFFFF' }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    ...makeCommonStyles(colors),
    content: {
      padding: spacing.md,
      gap: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      ...fonts.bold,
      fontSize: type.heading,
      color: colors.textPrimary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
    },
    subRow: {
      paddingLeft: spacing.lg + spacing.md,
    },
    rowBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    badge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    modalTitle: {
      ...fonts.bold,
      fontSize: type.stat,
      color: colors.textPrimary,
    },
    input: {
      ...fonts.regular,
      fontSize: type.body,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.input,
      padding: spacing.md,
    },
    label: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textSecondary,
    },
    colorRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    colorDot: {
      width: 30,
      height: 30,
      borderRadius: 15,
    },
    iconGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    cancelBtn: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    saveBtn: {
      borderRadius: radius.input,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    saveText: {
      ...fonts.semibold,
    },
  });
