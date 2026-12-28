-- Parent deletes and reference changes need the FK first, regardless of workspace.
-- Fail quickly on contention so a busy table cannot stall the deployment.
set local lock_timeout = '3s';
create index attempts_material_fk on public.attempts(material_id);
create index attempts_question_fk on public.attempts(question_id);
create index ideas_material_fk on public.ideas(material_id, visitor_id);
create index links_source_fk on public.links(source_idea_id);
create index links_target_fk on public.links(target_idea_id);
create index messages_material_fk on public.messages(material_id);
create index notes_idea_fk on public.notes(idea_id);
create index notes_material_fk on public.notes(material_id);
create index questions_idea_fk on public.questions(idea_id);
create index questions_material_fk on public.questions(material_id);
create index positions_material_fk on public.reading_positions(material_id);
create index reviews_idea_fk on public.reviews(idea_id);
create index reviews_note_fk on public.reviews(note_id);
create index rubrics_material_fk on public.teach_rubrics(material_id);
