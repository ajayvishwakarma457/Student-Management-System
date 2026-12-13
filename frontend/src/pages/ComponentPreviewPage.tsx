import { useState } from 'react';
import { toast } from 'sonner';

import {
  Button,
  Input,
  PasswordInput,
  Select,
  Checkbox,
  Textarea,
  Card,
  CardContent,
  Badge,
  Avatar,
  Spinner,
  Skeleton,
} from '../components/ui';

import { FormField } from '../components/forms/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { ConfirmationDialog } from '../components/common/ConfirmationDialog';

export default function ComponentPreviewPage() {
  const [open, setOpen] = useState(false);

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <PageHeader
        title="Component Library"
        description="Reusable UI component verification"
      />

      <Card>
        <CardContent className="space-y-4">
          <h2 className="font-semibold">
            Buttons
          </h2>

          <div className="flex flex-wrap gap-3">
            <Button>Primary</Button>

            <Button variant="success">
              Success
            </Button>

            <Button variant="danger">
              Danger
            </Button>

            <Button variant="outline">
              Outline
            </Button>

            <Button loading>
              Loading
            </Button>

            <Button disabled>
              Disabled
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <h2 className="font-semibold">
            Form Components
          </h2>

          <FormField id="name" label="Name" required>
            <Input
              id="name"
              placeholder="Enter name"
              required
            />
          </FormField>

          <FormField id="password" label="Password">
            <PasswordInput
              id="password"
              placeholder="Enter password"
            />
          </FormField>

          <FormField id="course" label="Course">
            <Select
              id="course"
              options={[
                {
                  label: 'Computer Science',
                  value: 'cs',
                },
                {
                  label: 'Information Technology',
                  value: 'it',
                },
              ]}
            />
          </FormField>

          <Checkbox
            label="Active student"
            defaultChecked
          />

          <FormField id="address" label="Address">
            <Textarea id="address" />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <h2 className="font-semibold">
            Status Components
          </h2>

          <div className="flex items-center gap-3">
            <Avatar name="Rahul Sharma" />

            <Badge variant="success">
              Active
            </Badge>

            <Badge variant="warning">
              Pending
            </Badge>

            <Badge variant="danger">
              Inactive
            </Badge>
          </div>

          <Spinner />

          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            onClick={() =>
              toast.success('Operation successful.')
            }
          >
            Show Toast
          </Button>

          <Button
            variant="danger"
            onClick={() => setOpen(true)}
          >
            Open Confirmation
          </Button>
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete record?"
        description="This is a synthetic demo record."
        confirmLabel="Delete"
        onConfirm={() => {
          toast.success('Demo operation successful.');
        }}
      />
    </main>
  );
}