import { BaseExceptionFilter } from '@nestjs/core';
import { ArgumentsHost, Catch, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '@prisma/client';

export type PrismaToHttpCodeMapping = {
  [key: string]: number;
};

export type ExceptionResponseData = {
  statusCode: number;
  message: string;
};

@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaClientExceptionFilter extends BaseExceptionFilter {
  prismaToHttp: PrismaToHttpCodeMapping = {
    P2000: HttpStatus.BAD_REQUEST,
    P2002: HttpStatus.CONFLICT,
    P2003: HttpStatus.CONFLICT,
    P2022: HttpStatus.INTERNAL_SERVER_ERROR,
    P2025: HttpStatus.NOT_FOUND,
    P2014: HttpStatus.BAD_REQUEST,
  };

  catch(
    exception:
      | Prisma.PrismaClientKnownRequestError
      | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ): any {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    let exceptionResponseData: ExceptionResponseData;

    console.error(exception);

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      exceptionResponseData = this.catchClientKnownRequestError(exception);
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      exceptionResponseData = this.catchValidationError(exception);
    }

    response
      .status(exceptionResponseData.statusCode)
      .json(exceptionResponseData);
  }

  catchClientKnownRequestError(
    exception: Prisma.PrismaClientKnownRequestError,
  ): ExceptionResponseData {
    let statusCode: number = this.prismaToHttp[exception.code];
    let message: string;
    let colName: string;

    switch (exception.code) {
      case 'P2000':
        colName = this.getMetaColumn(exception, 'column_name');
        message = `update: ${colName} is too long!`;
        break;

      case 'P2002':
        colName = this.getUniqueColumn(exception);
        message = `${colName} is already used`;
        break;

      case 'P2003':
        colName = this.getForeignKeyField(exception);
        message = `${colName} cannot be changed!`;
        break;

      case 'P2025':
        message = exception.message;
        break;

      case 'P2022':
        colName = this.getMetaColumn(exception, 'column');
        message = `Column '${colName}' does not exist in database`;
        break;

      case 'P2014':
        type Prisma2014Meta = {
          relation_name: string;
          model_a_name: string;
          model_b_name: string;
        };
        const meta: Prisma2014Meta = exception.meta as Prisma2014Meta;

        message = `The relation '${meta.relation_name}' is not satisfied. Perhaps a unique constraint violation?`;
        break;

      default:
        statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Undocumented error with database';
        console.log(exception.code);
        break;
    }

    return { statusCode, message };
  }

  /**
   * With driver adapters the error details sit in `meta.driverAdapterError.cause`
   * instead of the flat `meta` keys used by the Rust engine.
   */
  private getCause(
    exception: Prisma.PrismaClientKnownRequestError,
  ): Record<string, any> {
    const meta = (exception.meta ?? {}) as Record<string, any>;
    return meta.driverAdapterError?.cause ?? {};
  }

  private getMetaColumn(
    exception: Prisma.PrismaClientKnownRequestError,
    legacyKey: string,
  ): string {
    const meta = (exception.meta ?? {}) as Record<string, any>;
    return (meta[legacyKey] ?? this.getCause(exception).column) as string;
  }

  /// Unique indexes are named `<Model>_<column>_key`, so the column is the middle part.
  private getUniqueColumn(
    exception: Prisma.PrismaClientKnownRequestError,
  ): string {
    const meta = (exception.meta ?? {}) as Record<string, any>;
    const constraint = this.getCause(exception).constraint ?? {};
    const target: string | string[] | undefined =
      meta.target ?? constraint.fields ?? constraint.index;
    if (Array.isArray(target)) {
      return target.join(', ');
    }
    return typeof target === 'string' ? target.split('_')[1] ?? target : '';
  }

  private getForeignKeyField(
    exception: Prisma.PrismaClientKnownRequestError,
  ): string {
    const meta = (exception.meta ?? {}) as Record<string, any>;
    const constraint = this.getCause(exception).constraint ?? {};
    const field = meta.field_name ?? constraint.index ?? constraint.fields;
    return Array.isArray(field) ? field.join(', ') : (field as string);
  }

  catchValidationError(
    exception: Prisma.PrismaClientValidationError,
  ): ExceptionResponseData {
    const statusCode = HttpStatus.CONFLICT;
    const message =
      'Data validation failed: database was not expecting data of this form';
    return { statusCode, message };
  }
}
