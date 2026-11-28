from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('leads', '0002_callback'),
    ]

    operations = [
        migrations.AddField(
            model_name='callback',
            name='transferred_to_closing',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='callback',
            name='transferred_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
