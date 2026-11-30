from django.db import migrations, models


def _alter_assigned_to_nullability(apps, schema_editor, old_null, new_null):
    callback_model = apps.get_model("leads", "Callback")
    old_field = models.CharField(max_length=255, blank=True, null=old_null)
    new_field = models.CharField(max_length=255, blank=True, null=new_null)

    for field in (old_field, new_field):
        field.set_attributes_from_name("assigned_to")
        field.model = callback_model

    schema_editor.alter_field(
        callback_model,
        old_field,
        new_field,
        strict=False,
    )


def make_assigned_to_nullable(apps, schema_editor):
    _alter_assigned_to_nullability(apps, schema_editor, old_null=False, new_null=True)


def make_assigned_to_required(apps, schema_editor):
    _alter_assigned_to_nullability(apps, schema_editor, old_null=True, new_null=False)


class Migration(migrations.Migration):

    dependencies = [
        ("leads", "0003_callback_transfer_fields"),
    ]

    operations = [
        migrations.RunPython(
            make_assigned_to_nullable,
            make_assigned_to_required,
        ),
    ]
