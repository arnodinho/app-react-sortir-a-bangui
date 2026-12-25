import {Alert} from 'react-native';
import {useSelector} from 'react-redux';
import {useTranslation} from 'react-i18next';
import {userSelect} from '@selectors';

/**
 * Returns a function opening the Report screen (report content / block its
 * author), after inviting signed-out users to sign in.
 * params: {type: 'event'|'comment', id, authorId, authorName}
 */
export default function useReport(navigation) {
  const {t} = useTranslation();
  const user = useSelector(userSelect);

  return params => {
    const open = () => navigation.navigate('Report', params);
    if (user) {
      open();
      return;
    }
    Alert.alert({
      title: t('report'),
      message: t('report_login_required'),
      action: [
        {text: t('later')},
        {
          text: t('sign_in'),
          // The Alert screen pops itself after this callback: wait for it.
          onPress: () =>
            setTimeout(
              () =>
                navigation.navigate('SignIn', {source: 'report', success: open}),
              350,
            ),
        },
      ],
    });
  };
}
