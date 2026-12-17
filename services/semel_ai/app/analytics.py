"""Campaign measurements based on observed events, never assumed delivery or reading."""
from .core import rows
def campaign_metrics(conn,w):
    return rows(conn,"""WITH message_stats AS (
      SELECT campaign_id,count(*) AS messages,
        sum(status='draft') AS drafts,sum(status='queued') AS queued,
        sum(status='simulated') AS simulations,sum(status='uncertain') AS uncertain,
        sum(status='rejected') AS refused,sum(status='bounced') AS bounced,
        sum(sent_at IS NOT NULL) AS smtp_accepted,
        count(DISTINCT CASE WHEN sent_at IS NOT NULL THEN contact_id END) AS accepted_contacts,
        sum(coalesce(attempted_at,sent_at) IS NOT NULL) AS attempts
      FROM messages WHERE workspace_id=? GROUP BY campaign_id
    ), reply_stats AS (
      SELECT m.campaign_id,count(*) AS replies,
        count(DISTINCT CASE WHEN m.sent_at IS NOT NULL THEN m.contact_id END) AS replied_accepted_contacts,
        count(DISTINCT CASE WHEN r.category='interested' THEN m.contact_id END) AS interested,
        count(DISTINCT CASE WHEN r.category='optout' THEN m.contact_id END) AS optout,
        sum(r.category='unreviewed') AS unreviewed
      FROM replies r JOIN messages m ON m.id=r.message_id WHERE r.workspace_id=? GROUP BY m.campaign_id
    ), dsns AS (
      SELECT m.campaign_id,count(DISTINCT CASE WHEN e.kind='delivered' THEN e.message_id END) AS delivered_reports,
        count(DISTINCT CASE WHEN e.kind='delayed' THEN e.message_id END) AS delayed_reports
      FROM delivery_events e JOIN messages m ON m.id=e.message_id WHERE e.workspace_id=? AND e.source='dsn' GROUP BY m.campaign_id
    ), annotations AS (
      SELECT m.campaign_id,count(*) AS feedback_count,
        sum(f.rating=1) AS positive_feedback,sum(f.rating=-1) AS negative_feedback
      FROM feedback f JOIN messages m ON m.id=f.message_id WHERE f.workspace_id=? GROUP BY m.campaign_id
    )
    SELECT p.id,p.name,p.status,
      coalesce(s.messages,0) AS messages,coalesce(s.drafts,0) AS drafts,coalesce(s.queued,0) AS queued,
      coalesce(s.simulations,0) AS simulations,coalesce(s.uncertain,0) AS uncertain,
      coalesce(s.attempts,0) AS attempts,coalesce(s.smtp_accepted,0) AS smtp_accepted,
      coalesce(s.accepted_contacts,0) AS accepted_contacts,
      coalesce(s.refused,0) AS refused,coalesce(s.bounced,0) AS bounced,
      coalesce(r.replies,0) AS replies,coalesce(r.replied_accepted_contacts,0) AS replied_accepted_contacts,
      coalesce(r.interested,0) AS interested,coalesce(r.optout,0) AS optout,coalesce(r.unreviewed,0) AS unreviewed,
      coalesce(d.delivered_reports,0) AS delivered_reports,coalesce(d.delayed_reports,0) AS delayed_reports,
      coalesce(a.feedback_count,0) AS feedback_count,coalesce(a.positive_feedback,0) AS positive_feedback,coalesce(a.negative_feedback,0) AS negative_feedback
    FROM campaigns p LEFT JOIN message_stats s ON s.campaign_id=p.id
      LEFT JOIN reply_stats r ON r.campaign_id=p.id LEFT JOIN dsns d ON d.campaign_id=p.id
      LEFT JOIN annotations a ON a.campaign_id=p.id
    WHERE p.workspace_id=? ORDER BY p.id DESC LIMIT 200""",(w,w,w,w,w))
