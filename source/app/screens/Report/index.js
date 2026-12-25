import React, {useState} from 'react';
import {Alert, StyleSheet, TouchableOpacity, View} from 'react-native';
import {useDispatch, useSelector} from 'react-redux';
import {useTranslation} from 'react-i18next';
import {KeyboardAwareScrollView} from 'react-native-keyboard-controller';
import {BaseStyle, useTheme} from '@config';
import {Header, SafeAreaView, Icon, Text, Button, TextInput} from '@components';
import {moderationActions} from '@actions';
import {userSelect} from '@selectors';
import {clearCache} from '@services/cache';
import * as api from '@api';

// Same keys as sab_report_reasons() in wordpress/mu-plugins/sab-moderation.php.
const REASONS = ['offensive', 'spam', 'false', 'illegal', 'other'];

/** Report an event or a comment, and/or block its author. See useReport. */
export default function Report({navigation, route}) {
  const {type, id, authorId, authorName} = route.params;
  const {colors} = useTheme();
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const user = useSelector(userSelect);

  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const title = t(type === 'event' ? 'report_event' : 'report_comment');
  const canBlock = !!authorId && authorId !== String(user?.id);
  const blockTitle = t('block_user', {
    name: authorName ?? '',
    interpolation: {escapeValue: false},
  });

  const showError = (errorTitle, error) =>
    Alert.alert({
      title: errorTitle,
      message: error.response?.data?.message ?? error.message,
    });

  const onSend = async () => {
    setSending(true);
    try {
      await api.reportContent({
        type,
        id: Number(id),
        reason,
        details: details.trim(),
      });
      navigation.goBack();
      Alert.alert({type: 'success', title, message: t('report_success')});
    } catch (error) {
      setSending(false);
      showError(title, error);
    }
  };

  const block = async () => {
    setBlocking(true);
    try {
      await api.blockUser(Number(authorId));
      await clearCache(key => key.includes('|events'));
      dispatch(moderationActions.onUserBlocked(authorId));
      // An event's own screen has nothing left to show: leave it as well.
      navigation.pop(type === 'event' ? 2 : 1);
      Alert.alert({
        type: 'success',
        title: blockTitle,
        message: t('block_success'),
      });
    } catch (error) {
      setBlocking(false);
      showError(blockTitle, error);
    }
  };

  const onBlock = () =>
    Alert.alert({
      title: blockTitle,
      message: t('block_user_confirm'),
      action: [
        {text: t('cancel')},
        // The Alert screen pops itself after this callback: wait for it.
        {text: t('block'), onPress: () => setTimeout(block, 350)},
      ],
    });

  return (
    <View style={styles.flex}>
      <Header
        title={title}
        renderLeft={() => (
          <Icon
            name="arrow-left"
            size={20}
            color={colors.primary}
            enableRTL={true}
          />
        )}
        onPressLeft={() => navigation.goBack()}
      />
      <SafeAreaView
        style={BaseStyle.safeAreaView}
        edges={['right', 'left', 'bottom']}>
        <KeyboardAwareScrollView
          contentContainerStyle={styles.content}
          bottomOffset={20}
          keyboardShouldPersistTaps="handled">
          <Text headline semibold style={styles.question}>
            {t('report_reason')}
          </Text>
          {REASONS.map(item => {
            const active = item === reason;
            return (
              <TouchableOpacity
                key={item}
                accessibilityRole="radio"
                accessibilityState={{checked: active}}
                style={[styles.reason, {borderBottomColor: colors.border}]}
                onPress={() => setReason(item)}>
                <Text body1 style={active && {color: colors.primary}}>
                  {t(`report_${item}`)}
                </Text>
                {active && (
                  <Icon name="check" size={16} color={colors.primary} />
                )}
              </TouchableOpacity>
            );
          })}
          <TextInput
            style={styles.details}
            onChangeText={setDetails}
            textAlignVertical="top"
            multiline={true}
            maxLength={1000}
            placeholder={t('report_details')}
            value={details}
          />
          <Button
            full
            style={[styles.button, !reason && styles.disabled]}
            loading={sending}
            disabled={!reason || sending || blocking}
            onPress={onSend}>
            {t('report_send')}
          </Button>
          {canBlock && (
            <View style={[styles.block, {borderTopColor: colors.border}]}>
              <Text footnote grayColor>
                {t('block_user_info')}
              </Text>
              <Button
                full
                outline
                style={styles.button}
                loading={blocking}
                disabled={sending || blocking}
                onPress={onBlock}>
                {blockTitle}
              </Button>
            </View>
          )}
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  content: {padding: 20},
  question: {marginBottom: 10},
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  details: {marginTop: 20, height: 110},
  button: {marginTop: 15},
  disabled: {opacity: 0.5},
  block: {marginTop: 30, paddingTop: 20, borderTopWidth: 1},
});
