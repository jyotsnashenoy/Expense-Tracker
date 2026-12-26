import { useCallback, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, StyleSheet, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import * as Icons from '../../assets';
import { fonts, spacing, radius, CURRENCY, formatMoney, numeric } from '../../assets/theme';
import { getBudget, setBudget, getSetting, setSetting } from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';

const OPTIONS = [
  ['light', 'Light'],
  ['dark', 'Dark'],
];

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { mode, colors, setTheme } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [name, setName] = useState('');
  const [budget, setBudgetState] = useState(0);
  const [modal, setModal] = useState(null);
  const [draft, setDraft] = useState('');

  useFocusEffect(
    useCallback(() => {
      getSetting(db, 'name').then((n) => setName(n || ''));
      getBudget(db).then(setBudgetState);
    }, [db])
  );

  const openModal = (type) => {
    setDraft(type === 'name' ? name : budget > 0 ? String(budget) : '');
    setModal(type);
  };

  const saveModal = async () => {
    if (modal === 'name') {
      const next = draft.trim();
      await setSetting(db, 'name', next);
      setName(next);
    } else if (modal === 'budget') {
      const val = Number(draft.replace(',', '.')) || 0;
      const next = val > 0 ? val : 0;
      await setBudget(db, next);
      setBudgetState(next);
    }
    setModal(null);
  };

  const resetData = () => {
    Alert.alert('Reset all data?', "This can't be undone. All expenses and your monthly budget will be deleted.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          const photos = await db.getAllAsync('SELECT photo_uri FROM expenses WHERE photo_uri IS NOT NULL');
          for (const p of photos) {
            try {
              new File(p.photo_uri).delete();
            } catch {}
          }
          await db.execAsync('DELETE FROM expenses; DELETE FROM budgets;');
          setBudgetState(0);
        },
      },
    ]);
  };

  const showPrivacy = () => {
    Alert.alert(
      'Privacy Policy',
      'All your expenses, photos, budgets, and preferences are stored locally on your device. No data is collected or shared.'
    );
  };

  const initial = name ? name.trim()[0].toUpperCase() : 'S';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Profile</Text>

        <Pressable style={styles.profileCard} onPress={() => openModal('name')}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <Text style={styles.profileName}>{name || 'Tap to set name'}</Text>
          <Icons.Edit fill={colors.charcoal} width={20} height={20} />
        </Pressable>

        <Text style={styles.section}>Preferences</Text>
        <View style={styles.card}>
          <Pressable style={styles.row} onPress={() => openModal('budget')}>
            <View style={styles.rowLeft}>
              <Icons.Wallet fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Monthly budget</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={styles.rowValue}>{budget > 0 ? formatMoney(budget) : 'Not set'}</Text>
              <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
            </View>
          </Pressable>
          <Pressable style={[styles.row, styles.rowBorder]} onPress={() => router.push('/categories')}>
            <View style={styles.rowLeft}>
              <Icons.Categories fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Manage categories</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </Pressable>
        </View>

        <Text style={styles.section}>Appearance</Text>
        <View style={styles.segment}>
          {OPTIONS.map(([value, label]) => {
            const selected = mode === value;
            return (
              <Pressable
                key={value}
                onPress={() => setTheme(value)}
                style={[styles.segBtn, selected && { backgroundColor: colors.charcoal }]}
              >
                <Text style={[styles.segText, selected && { color: colors.onCharcoal }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section}>Data</Text>
        <Pressable style={styles.card} onPress={resetData}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Icons.Delete fill={colors.expense} width={20} height={20} />
              <Text style={[styles.rowText, { color: colors.expense }]}>Reset all data</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </View>
        </Pressable>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Icons.Info fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Version</Text>
            </View>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>
          <Pressable style={[styles.row, styles.rowBorder]} onPress={showPrivacy}>
            <View style={styles.rowLeft}>
              <Icons.Privacy fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Privacy policy</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={modal !== null} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modal === 'name' ? 'Edit Name' : `Monthly Budget (${CURRENCY})`}
            </Text>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              keyboardType={modal === 'budget' ? 'decimal-pad' : 'default'}
              placeholder={modal === 'name' ? 'Your name' : '0 (no limit)'}
              placeholderTextColor={colors.textSecondary}
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.rowText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={saveModal}>
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, gap: spacing.sm },
    title: { fontFamily: fonts.bold, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.xs },
    profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: fonts.bold, fontSize: 18, color: colors.textPrimary },
    profileName: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.textPrimary },
    section: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary, marginTop: spacing.xs },
    card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md },
    rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    rowRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    rowText: { fontFamily: fonts.semibold, color: colors.textPrimary },
    rowValue: { fontFamily: fonts.semibold, color: colors.textSecondary, ...numeric },
    segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.chip, padding: 4, borderWidth: 1, borderColor: colors.border },
    segBtn: { flex: 1, paddingVertical: spacing.xs + 4, borderRadius: radius.chip, alignItems: 'center' },
    segText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textPrimary },
    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg },
    modalCard: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.md, gap: spacing.md },
    modalTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.textPrimary },
    input: { fontFamily: fonts.regular, color: colors.textPrimary, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, padding: spacing.md },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
    cancelBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    saveBtn: { backgroundColor: colors.charcoal, borderRadius: radius.input, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
    saveText: { fontFamily: fonts.semibold, color: colors.onCharcoal },
  });
