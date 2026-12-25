<?php
/**
 * Plugin Name: Sortir à Bangui – Signalement et blocage
 * Description: Signaler un avis ou un événement, bloquer un utilisateur (exigé par l'App Store,
 *              règle 1.2 « contenu généré par les utilisateurs »).
 * Version:     1.0.1
 *
 * Installation : copier ce fichier dans wp-content/mu-plugins/ (chargé automatiquement).
 *
 * Routes (utilisateur connecté, JWT) :
 *   POST sab/v1/reports         type (event|comment), id, reason, details  → {success}
 *   GET  sab/v1/blocks                                                     → {success, data: [{id, name}]}
 *   POST sab/v1/blocks          user_id                                    → {success}
 *   POST sab/v1/blocks/remove   user_id                                    → {success}
 *
 * Signalements : type de contenu privé « sab_report » (menu « Signalements » de wp-admin, éditeurs
 * et administrateurs) + e-mail à l'admin. Rien n'est masqué automatiquement : c'est à l'admin de
 * dépublier le contenu (Apple attend un traitement sous 24 h).
 *
 * Blocages : usermeta « _sab_blocked_user », une ligne par utilisateur bloqué. Les avis (réponse de
 * listar/v1/comments, Listar non modifié) et les événements (sab-events.php) des utilisateurs
 * bloqués sont retirés des réponses pour celui qui bloque, et pour lui seul.
 */

if (!defined('ABSPATH')) {
    exit;
}

const SAB_REPORT_POST_TYPE   = 'sab_report';
const SAB_REPORT_MAX_PER_DAY = 20;
const SAB_BLOCKED_META       = '_sab_blocked_user';

function sab_report_reasons()
{
    return [
        'offensive' => 'Contenu offensant ou haineux',
        'spam'      => 'Spam ou publicité',
        'false'     => 'Information fausse ou trompeuse',
        'illegal'   => 'Contenu illégal ou dangereux',
        'other'     => 'Autre',
    ];
}

add_action('init', function () {
    // Les utilisateurs de l'app ont le rôle « author » : réserver l'écran aux modérateurs.
    $caps = array_fill_keys([
        'edit_posts', 'edit_others_posts', 'edit_private_posts', 'edit_published_posts',
        'publish_posts', 'read_private_posts', 'delete_posts', 'delete_others_posts',
        'delete_private_posts', 'delete_published_posts',
    ], 'moderate_comments');
    $caps['create_posts'] = 'do_not_allow';

    register_post_type(SAB_REPORT_POST_TYPE, [
        'labels'           => [
            'name'          => 'Signalements',
            'singular_name' => 'Signalement',
            'edit_item'     => 'Signalement',
            'all_items'     => 'Tous les signalements',
        ],
        'public'           => false,
        'show_ui'          => true,
        'show_in_rest'     => false,
        'menu_icon'        => 'dashicons-flag',
        'supports'         => ['title', 'editor', 'author'],
        'capabilities'     => $caps,
        'map_meta_cap'     => true,
        // Garder les signalements d'un compte supprimé.
        'delete_with_user' => false,
    ]);
});

/** Ids (entiers) des utilisateurs bloqués par $user_id. */
function sab_blocked_user_ids($user_id)
{
    if (!$user_id) {
        return [];
    }
    return array_values(array_unique(array_filter(
        array_map('intval', get_user_meta($user_id, SAB_BLOCKED_META))
    )));
}

function sab_moderation_mail($subject, $body)
{
    wp_mail(
        get_option('admin_email'),
        '[Sortir à Bangui] ' . wp_specialchars_decode($subject, ENT_QUOTES),
        wp_specialchars_decode($body, ENT_QUOTES)
    );
}

add_action('rest_api_init', function () {
    $auth = function () {
        return is_user_logged_in()
            ? true
            : new WP_Error('rest_permission', 'Vous devez être connecté.', ['status' => 401]);
    };
    $id = ['type' => 'integer', 'required' => true, 'minimum' => 1];

    register_rest_route('sab/v1', '/reports', [
        'methods'             => 'POST',
        'callback'            => 'sab_report_create',
        'permission_callback' => $auth,
        'args'                => [
            'type'    => ['type' => 'string', 'required' => true, 'enum' => ['event', 'comment']],
            'id'      => $id,
            'reason'  => ['type' => 'string', 'required' => true, 'enum' => array_keys(sab_report_reasons())],
            'details' => ['type' => 'string', 'default' => ''],
        ],
    ]);
    register_rest_route('sab/v1', '/blocks', [
        [
            'methods'             => 'GET',
            'callback'            => 'sab_blocks_list',
            'permission_callback' => $auth,
        ],
        [
            'methods'             => 'POST',
            'callback'            => 'sab_blocks_add',
            'permission_callback' => $auth,
            'args'                => ['user_id' => $id],
        ],
    ]);
    register_rest_route('sab/v1', '/blocks/remove', [
        'methods'             => 'POST',
        'callback'            => 'sab_blocks_remove',
        'permission_callback' => $auth,
        'args'                => ['user_id' => $id],
    ]);
});

/** Contenu visé par un signalement : [titre, texte, id de l'auteur, lien wp-admin], ou null. */
function sab_report_target($type, $id)
{
    if ($type === 'event') {
        $post = get_post($id);
        if (!$post || $post->post_type !== 'sab_event' || $post->post_status !== 'publish') {
            return null;
        }
        return [
            'Événement « ' . $post->post_title . ' »',
            $post->post_content,
            (int) $post->post_author,
            admin_url('post.php?post=' . $post->ID . '&action=edit'),
        ];
    }
    $comment = get_comment($id);
    if (!$comment || $comment->comment_approved !== '1') {
        return null;
    }
    return [
        'Avis de ' . $comment->comment_author . ' sur « ' . get_post_field('post_title', $comment->comment_post_ID) . ' »',
        $comment->comment_content,
        (int) $comment->user_id,
        admin_url('comment.php?action=editcomment&c=' . $comment->comment_ID),
    ];
}

function sab_report_create(WP_REST_Request $request)
{
    $user_id = get_current_user_id();
    $type    = $request['type'];
    $id      = (int) $request['id'];
    $target  = sab_report_target($type, $id);
    if (!$target) {
        return new WP_Error('sab_report_not_found', "Ce contenu n'est plus disponible.", ['status' => 404]);
    }
    list($title, $text, $author_id, $link) = $target;
    if ($author_id === $user_id) {
        return new WP_Error('sab_report_own', 'Vous ne pouvez pas signaler votre propre contenu.', ['status' => 400]);
    }

    // Déjà signalé par cette personne : même réponse, sans doublon ni nouvel e-mail.
    $key      = $type . ':' . $id;
    $existing = get_posts([
        'post_type'      => SAB_REPORT_POST_TYPE,
        'post_status'    => 'any',
        'author'         => $user_id,
        'meta_key'       => '_sab_report_target',
        'meta_value'     => $key,
        'fields'         => 'ids',
        'posts_per_page' => 1,
    ]);
    if ($existing) {
        return ['success' => true];
    }

    $recent = get_posts([
        'post_type'      => SAB_REPORT_POST_TYPE,
        'post_status'    => 'any',
        'author'         => $user_id,
        'date_query'     => [['after' => '24 hours ago']],
        'fields'         => 'ids',
        'posts_per_page' => SAB_REPORT_MAX_PER_DAY,
    ]);
    if (count($recent) >= SAB_REPORT_MAX_PER_DAY) {
        return new WP_Error('sab_report_rate_limit',
            'Vous avez envoyé trop de signalements aujourd\'hui. Réessayez demain.', ['status' => 429]);
    }

    $reason  = sab_report_reasons()[$request['reason']];
    $details = mb_substr(sanitize_textarea_field((string) $request['details']), 0, 1000);
    $body    = "Motif : {$reason}\n"
        . ($details !== '' ? "Précisions : {$details}\n" : '')
        . "\n{$title}\n" . wp_strip_all_tags($text) . "\n\nModérer ce contenu : {$link}";

    $report_id = wp_insert_post(wp_slash([
        'post_type'    => SAB_REPORT_POST_TYPE,
        'post_status'  => 'private',
        'post_title'   => $title . ' — ' . $reason,
        'post_content' => $body,
        'post_author'  => $user_id,
        'meta_input'   => ['_sab_report_target' => $key],
    ]), true);
    if (is_wp_error($report_id)) {
        return $report_id;
    }

    sab_moderation_mail(
        'Contenu signalé : ' . $title,
        "Un contenu a été signalé depuis l'application (à traiter sous 24 h).\n\n"
        . 'Signalé par : ' . wp_get_current_user()->display_name . "\n" . $body
    );
    return ['success' => true];
}

function sab_blocks_list()
{
    $data = [];
    foreach (sab_blocked_user_ids(get_current_user_id()) as $id) {
        $user = get_userdata($id);
        if ($user) { // compte supprimé depuis : ignoré
            $data[] = ['id' => $id, 'name' => $user->display_name];
        }
    }
    return ['success' => true, 'data' => $data];
}

function sab_blocks_add(WP_REST_Request $request)
{
    $user_id = get_current_user_id();
    $blocked = get_userdata((int) $request['user_id']);
    if (!$blocked) {
        return new WP_Error('sab_block_not_found', 'Utilisateur introuvable.', ['status' => 404]);
    }
    if ($blocked->ID === $user_id) {
        return new WP_Error('sab_block_self', 'Vous ne pouvez pas vous bloquer vous-même.', ['status' => 400]);
    }
    if (!in_array($blocked->ID, sab_blocked_user_ids($user_id), true)) {
        add_user_meta($user_id, SAB_BLOCKED_META, $blocked->ID);
        // Apple demande que l'éditeur soit prévenu d'un blocage.
        sab_moderation_mail(
            'Utilisateur bloqué : ' . $blocked->display_name,
            wp_get_current_user()->display_name . ' a bloqué ' . $blocked->display_name
            . " depuis l'application. Vérifiez les contenus publiés par ce compte :\n"
            . admin_url('user-edit.php?user_id=' . $blocked->ID)
        );
    }
    return ['success' => true];
}

function sab_blocks_remove(WP_REST_Request $request)
{
    delete_user_meta(get_current_user_id(), SAB_BLOCKED_META, (int) $request['user_id']);
    return ['success' => true];
}

// Réponse de listar/v1/comments (publique). Pour tous : retirer l'e-mail, l'adresse IP et le navigateur
// des auteurs, que Listar renvoie tels quels. Pour celui qui bloque : retirer les avis des utilisateurs
// bloqués (la note moyenne ne change pas).
add_filter('rest_post_dispatch', function ($response, $server, $request) {
    // WordPress ignore la casse des routes : la comparaison aussi.
    if (strcasecmp(untrailingslashit($request->get_route()), '/listar/v1/comments') !== 0
        || !$response instanceof WP_REST_Response) {
        return $response;
    }
    $data = $response->get_data();
    if (empty($data['data']) || !is_array($data['data'])) {
        return $response;
    }
    $blocked = sab_blocked_user_ids(get_current_user_id());
    $rows    = [];
    foreach ($data['data'] as $comment) {
        // Copie en tableau : ne pas modifier les objets WP_Comment, gardés en cache par WordPress.
        $row = is_object($comment) ? get_object_vars($comment) : $comment;
        if (is_array($row)) {
            if (in_array((int) ($row['user_id'] ?? 0), $blocked, true)) {
                continue;
            }
            unset($row['comment_author_email'], $row['comment_author_IP'], $row['comment_agent']);
        }
        $rows[] = $row;
    }
    $data['data'] = $rows;
    $response->set_data($data);
    return $response;
}, 10, 3);
